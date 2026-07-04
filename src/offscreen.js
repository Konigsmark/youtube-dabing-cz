/* Offscreen: zachytí zvuk (a volitelně obraz) karty, streamuje do Gemini Live API,
 * přehrává přeložené audio. Volitelně nahrává: VIDEO (.webm) a/nebo AUDIO (.wav, časově sedící).
 * Zachytávání zvuku běží přes AudioWorklet (src/capture-worklet.js) – nízká latence,
 * low-pass proti aliasingu a silence-gate (šetří vstupní API tokeny). */
let ws = null, ready = false, captureStream = null;
let inCtx = null, workletNode = null, srcNode = null;
let outCtx = null, nextTime = 0, outGain = null;
let srcRate = 48000;
const audioBuffered = [];
let apiKeyG = null, langG = "cs", capturing = false, reconnecting = false, reconnectTimer = null, reconnectAttempts = 0;

// === ÚSPORA API === silence-gate (worklet posílá RMS, tady rozhodujeme o odeslání)
const GATE_ENABLED = false;    // silence-gate dočasně VYPNUTÝ (tvořil artefakty/praskání v překladu)
const SILENCE_RMS = 0.010;     // práh hlasitosti pro "ticho"
const SILENCE_HOLD_MS = 800;   // po posledním zvuku ještě chvíli posílej (dojezd věty)
let lastVoiceTs = 0, gatedMs = 0;

// nahrávání
let recVideoOn = false, recAudioOn = false, recMp3On = false;
let videoRec = null, videoChunks = [], recDest = null;
let pcmTap = null, recPcm = [];

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.target !== "offscreen") return;
  if (msg.type === "GEMINI_OFFSCREEN_START") start(msg).catch((e) => report("err", String(e)));
  if (msg.type === "GEMINI_OFFSCREEN_STOP") stop();
});

function report(kind, text) {
  try { chrome.runtime.sendMessage({ target: "background", type: "GEMINI_STATUS", kind, text }); } catch (e) {}
}

let recBase = "youtube-dabing";
async function start({ streamId, apiKey, lang, recordVideo, recordAudio, recordMp3, title }) {
  await stop();
  recVideoOn = !!recordVideo; recAudioOn = !!recordAudio; recMp3On = !!recordMp3;
  recBase = safeName(title) + "-dabing";

  const gum = { audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } } };
  if (recVideoOn) gum.video = { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } };
  captureStream = await navigator.mediaDevices.getUserMedia(gum);

  inCtx = new AudioContext();
  try { await inCtx.resume(); } catch (e) {}
  srcRate = inCtx.sampleRate;
  lastVoiceTs = 0; gatedMs = 0;
  // === AudioWorklet capture === (nahrazuje zastaralý ScriptProcessorNode)
  await inCtx.audioWorklet.addModule(chrome.runtime.getURL("src/capture-worklet.js"));
  srcNode = inCtx.createMediaStreamSource(captureStream);
  workletNode = new AudioWorkletNode(inCtx, "capture-processor", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
  workletNode.port.onmessage = (e) => onCaptureChunk(e.data);
  srcNode.connect(workletNode);
  workletNode.connect(inCtx.destination);   // drží graf "naživu" (výstup je ticho)

  outCtx = new AudioContext();
  try { await outCtx.resume(); } catch (e) {}
  nextTime = 0;
  outGain = outCtx.createGain(); outGain.gain.value = 1;   // čistá zvuková cesta do reproduktorů
  outGain.connect(outCtx.destination);

  // --- příprava nahrávání ---
  videoRec = null; videoChunks = []; recDest = null; pcmTap = null; recPcm = [];
  if (recVideoOn || recAudioOn) recDest = outCtx.createMediaStreamDestination();

  if (recAudioOn) {
    // odbočka pro WAV – NEleží ve slyšitelné cestě (ScriptProcessor umí lupat), jen zaznamenává
    pcmTap = outCtx.createScriptProcessor(4096, 1, 1);
    pcmTap.onaudioprocess = (e) => {
      const inp = e.inputBuffer.getChannelData(0);
      if (recAudioOn) recPcm.push(new Float32Array(inp));
    };
    const sink = outCtx.createGain(); sink.gain.value = 0;   // tichý výstup, jen aby se tap "pumpoval"
    pcmTap.connect(sink); sink.connect(outCtx.destination);
  }

  if (recVideoOn) {
    try {
      const vtypes = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
      let vmime = ""; for (const t of vtypes) { if (MediaRecorder.isTypeSupported(t)) { vmime = t; break; } }
      const vtrack = captureStream.getVideoTracks()[0];
      const atrack = recDest.stream.getAudioTracks()[0];
      const tr = []; if (vtrack) tr.push(vtrack); if (atrack) tr.push(atrack);
      videoRec = new MediaRecorder(new MediaStream(tr), vmime ? { mimeType: vmime } : undefined);
      videoRec.ondataavailable = (e) => { if (e.data && e.data.size) videoChunks.push(e.data); };
      videoRec.onstop = () => saveVideo();
      videoRec.start(1000);
    } catch (e) { report("err", "Nahrávání videa nelze spustit: " + e); }
  }
  if (recVideoOn || recAudioOn) report("info", "Nahrávám" + (recVideoOn ? " video" : "") + (recAudioOn ? " audio" : "") + "…");

  // --- WebSocket Gemini Live (session resumption + komprese kontextu = dlouhé relace, stálý hlas) ---
  apiKeyG = apiKey; langG = lang || "cs";
  capturing = true; reconnecting = false; reconnectAttempts = 0;
  connectWS();

  report("info", "Zachytávám zvuk karty");
}

function connectWS() {
  const url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(apiKeyG);
  ws = new WebSocket(url);
  ws.onopen = () => {
    ws.send(JSON.stringify({
      setup: {
        model: "models/gemini-3.5-live-translate-preview",
        outputAudioTranscription: {},
        generationConfig: {
          responseModalities: ["AUDIO"],
          translationConfig: { targetLanguageCode: langG || "cs", echoTargetLanguage: false }
        }
      }
    }));
    report("info", "WS otevřen, posílám setup");
  };
  ws.onmessage = async (ev) => {
    let data = ev.data; if (data instanceof Blob) data = await data.text();
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (m.setupComplete) { ready = true; reconnectAttempts = 0; report("info", "Gemini připraven, streamuji zvuk"); return; }
    if (m.goAway) { report("info", "Obnovuji spojení…"); scheduleReconnect(); return; }
    const sc = m.serverContent; if (!sc) return;
    if (sc.outputTranscription && sc.outputTranscription.text) report("transcript", sc.outputTranscription.text);
    const parts = sc.modelTurn && sc.modelTurn.parts;
    if (parts) for (const p of parts) if (p.inlineData && p.inlineData.data) playPcm24(p.inlineData.data);
  };
  ws.onerror = () => report("err", "Chyba WebSocketu (klíč/limit?)");
  ws.onclose = (e) => {
    ready = false;
    if (capturing) scheduleReconnect();                              // obnov přes session resumption
    else report("info", "WS zavřen: " + (e.reason || e.code));
  };
}

function scheduleReconnect() {
  if (!capturing || reconnecting) return;
  reconnecting = true; ready = false;
  try { if (ws) { ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } } catch (e) {}
  ws = null;
  if (reconnectAttempts >= 6) { report("err", "Gemini se opakovaně odpojuje – spusť dabing prosím znovu."); capturing = false; reconnecting = false; return; }
  const delay = Math.min(600 * Math.pow(2, reconnectAttempts), 8000);
  reconnectAttempts++;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => { reconnecting = false; if (capturing) connectWS(); }, delay);
}

// === AudioWorklet capture === příjem hotového 16k PCM z workletu + silence-gate
function onCaptureChunk({ pcm, rms }) {
  if (!(ready && ws && ws.readyState === WebSocket.OPEN)) return;   // během (re)connectu zahoď – žádný burst
  if (GATE_ENABLED) {
    const now = Date.now();
    if (rms >= SILENCE_RMS) { lastVoiceTs = now; }
    else if (now - lastVoiceTs > SILENCE_HOLD_MS) { gatedMs += 100; return; }
  }
  const payload = JSON.stringify({ realtimeInput: { audio: { data: b64FromBytes(new Uint8Array(pcm)), mimeType: "audio/pcm;rate=16000" } } });
  ws.send(payload);
}
function flushBuffered() { while (audioBuffered.length && ws && ws.readyState === WebSocket.OPEN) ws.send(audioBuffered.shift()); }

function playPcm24(b64) {
  try {
    if (outCtx.state === "suspended") { outCtx.resume(); }
    const bytes = bytesFromB64(b64);
    const i16 = new Int16Array(bytes.buffer);
    const f32 = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 0x8000;
    const ab = outCtx.createBuffer(1, f32.length, 24000);
    ab.copyToChannel(f32, 0);
    const node = outCtx.createBufferSource();
    node.buffer = ab;
    node.connect(outGain || outCtx.destination);        // čistá slyšitelná cesta (bez ScriptProcessoru)
    if (pcmTap) { try { node.connect(pcmTap); } catch (e) {} }   // odbočka pro WAV
    if (recDest) { try { node.connect(recDest); } catch (e) {} } // pro webm video
    const now = outCtx.currentTime;
    const LEAD = 0.12;                                   // rezerva proti podtečení (méně lupání)
    if (nextTime < now + 0.02) nextTime = now + LEAD;
    node.start(nextTime);
    nextTime += ab.duration;
  } catch (e) { report("err", "play: " + e); }
}

// ---- ukládání ----
function saveVideo() {
  if (!videoChunks.length) return;
  const blob = new Blob(videoChunks, { type: (videoRec && videoRec.mimeType) || "video/webm" });
  download(blob, recBase + ".webm");
  report("info", "Video uloženo (" + Math.round(blob.size / 1048576) + " MB).");
  videoChunks = [];
}
function saveAudio() {
  if (!recPcm.length) return;
  const rate = outCtx ? outCtx.sampleRate : 48000;
  let blob, ext;
  if (recMp3On && typeof lamejs !== "undefined") { blob = encodeMp3(recPcm, rate); ext = "mp3"; }
  else { blob = encodeWav(recPcm, rate); ext = "wav"; }
  download(blob, recBase + "." + ext);
  report("info", "Audio (" + ext.toUpperCase() + ") uloženo (" + Math.round(blob.size / 1048576) + " MB).");
  recPcm = [];
}
function encodeMp3(chunks, rate) {
  let len = 0; for (const c of chunks) len += c.length;
  const pcm = new Int16Array(len); let o = 0;
  for (const c of chunks) { for (let i = 0; i < c.length; i++) { let s = Math.max(-1, Math.min(1, c[i])); pcm[o++] = s < 0 ? s * 0x8000 : s * 0x7fff; } }
  const enc = new lamejs.Mp3Encoder(1, rate, 128);
  const bs = 1152, out = [];
  for (let i = 0; i < pcm.length; i += bs) {
    const buf = enc.encodeBuffer(pcm.subarray(i, i + bs));
    if (buf.length > 0) out.push(new Uint8Array(buf));
  }
  const end = enc.flush();
  if (end.length > 0) out.push(new Uint8Array(end));
  return new Blob(out, { type: "audio/mpeg" });
}
function encodeWav(chunks, rate) {
  let len = 0; for (const c of chunks) len += c.length;
  const pcm = new Int16Array(len); let o = 0;
  for (const c of chunks) { for (let i = 0; i < c.length; i++) { let s = Math.max(-1, Math.min(1, c[i])); pcm[o++] = s < 0 ? s * 0x8000 : s * 0x7fff; } }
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const dv = new DataView(buf);
  const ws_ = (off, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i)); };
  ws_(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); ws_(8, "WAVE");
  ws_(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  ws_(36, "data"); dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return new Blob([buf], { type: "audio/wav" });
}
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  if (chrome.downloads && chrome.downloads.download) {
    chrome.downloads.download({ url, filename: name, saveAs: true }, () => setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 120000));
  } else {
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
}
function safeName(t) {
  let n = (t || "youtube").replace(/[\\/:*?"<>|]/g, "-").replace(/[\x00-\x1f]/g, "").replace(/\s+/g, " ").trim();
  n = n.replace(/[ .]+$/, "");           // Windows nemá rád koncovou tečku/mezeru
  return n.slice(0, 120) || "youtube";
}

async function stop() {
  ready = false;
  capturing = false; reconnecting = false; reconnectAttempts = 0;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (gatedMs > 0) { report("info", "Ušetřeno ticha: ~" + Math.round(gatedMs / 1000) + " s vstupu."); gatedMs = 0; }
  audioBuffered.length = 0;
  // dokonči nahrávky (video přes onstop, audio rovnou)
  if (videoRec && videoRec.state !== "inactive") { try { videoRec.stop(); } catch (e) {} }
  if (recAudioOn) { try { saveAudio(); } catch (e) {} }
  recAudioOn = false; recVideoOn = false; recMp3On = false;
  try { if (ws) ws.close(); } catch (e) {} ws = null;
  try { if (pcmTap) pcmTap.disconnect(); } catch (e) {} pcmTap = null;
  try { if (outGain) outGain.disconnect(); } catch (e) {} outGain = null;
  try { if (workletNode) workletNode.disconnect(); } catch (e) {} workletNode = null;
  try { if (srcNode) srcNode.disconnect(); } catch (e) {}
  try { if (inCtx) await inCtx.close(); } catch (e) {} inCtx = null;
  try { if (outCtx) await outCtx.close(); } catch (e) {} outCtx = null;
  recDest = null;
  if (captureStream) { captureStream.getTracks().forEach((t) => t.stop()); captureStream = null; }
}

function b64FromBytes(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function bytesFromB64(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
