/* Offscreen (Store build): zachytí zvuk karty, streamuje do Gemini Live API a přehrává překlad.
 * BEZ nahrávání a ukládání souborů – pouze živý dabing. */
let ws = null, ready = false, captureStream = null;
let inCtx = null, workletNode = null, srcNode = null;
let outCtx = null, nextTime = 0, outGain = null;
let srcRate = 48000;
let apiKeyG = null, langG = "cs", capturing = false, reconnecting = false, reconnectTimer = null, reconnectAttempts = 0;

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.target !== "offscreen") return;
  if (msg.type === "GEMINI_OFFSCREEN_START") start(msg).catch((e) => report("err", String(e)));
  if (msg.type === "GEMINI_OFFSCREEN_STOP") stop();
});

function report(kind, text) {
  try { chrome.runtime.sendMessage({ target: "background", type: "GEMINI_STATUS", kind, text }); } catch (e) {}
}

async function start({ streamId, apiKey, lang }) {
  await stop();
  const gum = { audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } } };
  captureStream = await navigator.mediaDevices.getUserMedia(gum);

  inCtx = new AudioContext();
  try { await inCtx.resume(); } catch (e) {}
  srcRate = inCtx.sampleRate;
  await inCtx.audioWorklet.addModule(chrome.runtime.getURL("src/capture-worklet.js"));
  srcNode = inCtx.createMediaStreamSource(captureStream);
  workletNode = new AudioWorkletNode(inCtx, "capture-processor", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
  workletNode.port.onmessage = (e) => onCaptureChunk(e.data);
  srcNode.connect(workletNode);
  workletNode.connect(inCtx.destination);

  outCtx = new AudioContext();
  try { await outCtx.resume(); } catch (e) {}
  nextTime = 0;
  outGain = outCtx.createGain(); outGain.gain.value = 1; outGain.connect(outCtx.destination);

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
    if (capturing) scheduleReconnect();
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

function onCaptureChunk({ pcm }) {
  if (!(ready && ws && ws.readyState === WebSocket.OPEN)) return;   // během (re)connectu zahoď
  const payload = JSON.stringify({ realtimeInput: { audio: { data: b64FromBytes(new Uint8Array(pcm)), mimeType: "audio/pcm;rate=16000" } } });
  ws.send(payload);
}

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
    node.connect(outGain || outCtx.destination);
    const now = outCtx.currentTime;
    const LEAD = 0.12;
    if (nextTime < now + 0.02) nextTime = now + LEAD;
    node.start(nextTime);
    nextTime += ab.duration;
  } catch (e) { report("err", "play: " + e); }
}

async function stop() {
  ready = false;
  capturing = false; reconnecting = false; reconnectAttempts = 0;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  try { if (ws) ws.close(); } catch (e) {} ws = null;
  try { if (outGain) outGain.disconnect(); } catch (e) {} outGain = null;
  try { if (workletNode) workletNode.disconnect(); } catch (e) {} workletNode = null;
  try { if (srcNode) srcNode.disconnect(); } catch (e) {}
  try { if (inCtx) await inCtx.close(); } catch (e) {} inCtx = null;
  try { if (outCtx) await outCtx.close(); } catch (e) {} outCtx = null;
  if (captureStream) { captureStream.getTracks().forEach((t) => t.stop()); captureStream = null; }
}

function b64FromBytes(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function bytesFromB64(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
