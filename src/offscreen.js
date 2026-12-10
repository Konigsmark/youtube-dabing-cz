/* Offscreen (Store build): zachytí zvuk karty, streamuje do Gemini Live API a přehrává překlad.
 * Volitelný místní záznam MP4 a MP3. */
let ws = null, ready = false, captureStream = null;
let inCtx = null, workletNode = null, srcNode = null;
let outCtx = null, nextTime = 0, outGain = null;
// Hlasitost poslechu: outGain (nahrávka ho odebírá beze změny) → listenGain → limiter → reproduktory.
let listenGain = null, limiter = null, gainDbG = 0;
const GAIN_MIN_DB = -24, GAIN_MAX_DB = 12;
// Původní zvuk pod dabingem: záchyt karty ji v Chrome ztlumí, tady se vrací zeslabený do reproduktorů.
// Do Gemini jde dál v plné síle. origRec ho volitelně přimíchá do nahrávky ve stejné síle jako poslech.
let origSrc = null, origGain = null, origRec = null, recordTap = null, origPctG = 0;
const ORIG_MAX_PCT = 50;
// Utlumení řeči v originálu (VoiceCut níže): stereo = odečtení středu, mono = potlačení pásma řeči.
let voiceCut = null, voiceCutG = false;
let srcRate = 48000;
let draining = false, lastOutputAt = 0, pendingRecording = false;
let sessionOptions = true;
let resumeHandle = null, inputBacklog = [], connectionTimer = null;
let apiKeyG = null, langG = "cs", capturing = false, reconnecting = false, reconnectTimer = null, reconnectAttempts = 0;
const MODELS = { g4: "models/gemini-4-live-translate", g35: "models/gemini-3.5-live-translate-preview" };
const MODEL_NAMES = { g4: "Gemini 4 Live Translate", g35: "Gemini Live Translate 3.5" };
// Hlasy jsou v gemini-voices.js, stejné jako v aplikaci pro Android. Pevný hlas je zdokumentovaný jen pro Gemini 4;
// bez něj model napodobuje mluvčího z videa.
let modelG = "g4", voiceG = "", voiceDropped = false;

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (!msg || msg.target !== "offscreen") return;
  if (msg.type === "GEMINI_OFFSCREEN_START") { start(msg).then(() => send?.({ok:true})).catch(async (e) => { await stop(); report("err", String(e)); send?.({error:String(e)}); }); return true; }
  if (msg.type === 'GEMINI_OFFSCREEN_ARM') {
    (async () => {
      if (!ready || !outCtx || !captureStream || !pendingRecording) throw Error('Překladač není připraven k nahrávání.');
      await DubRecording.begin(outCtx, recordTap || outGain, captureStream); pendingRecording = false; return {ok:true};
    })().then(send).catch(e => send({error:e.message})); return true;
  }
  if (msg.type === "GEMINI_OFFSCREEN_FINISH") { finishFullVideo().then(() => send({ok:true})).catch(e => send({error:e.message})); return true; }
  if (msg.type === "GEMINI_OFFSCREEN_GAIN") { setListenGain(msg.db); send?.({ok:true, db:gainDbG}); return; }
  if (msg.type === "GEMINI_OFFSCREEN_ORIGINAL") { setOriginal(msg.pct); send?.({ok:true, pct:origPctG}); return; }
  if (msg.type === "GEMINI_OFFSCREEN_VOICECUT") { voiceCutG = !!msg.on; voiceCut?.set(voiceCutG); send?.({ok:true, on:voiceCutG}); return; }
  if (msg.type === "GEMINI_OFFSCREEN_STOP") { stop().then(() => send({ok:true})).catch(e => send({error:String(e)})); return true; }
});

function report(kind, text) {
  try { chrome.runtime.sendMessage({ target: "background", type: "GEMINI_STATUS", kind, text, model: modelG }); } catch (e) {}
}

async function start({ streamId, apiKey, lang, record, fullVideo, metadata, model, voice, gain, original, recordOriginal, voiceCut: cut }) {
  await stop();
  modelG = model === "g35" ? "g35" : "g4"; voiceG = GeminiVoices.resolve(voice); voiceDropped = false; sessionOptions = true;
  draining = false; lastOutputAt = 0; resumeHandle = null; inputBacklog = [];
  DubRecording.configure(metadata);
  const gum = { audio: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId } } };
  if (record) gum.video = { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } };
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
  outGain = outCtx.createGain(); outGain.gain.value = 1;
  gainDbG = clampDb(gain);
  listenGain = outCtx.createGain(); listenGain.gain.value = dbToGain(gainDbG);
  // Omezovač: zesílený hlas nepřekročí -1 dBFS, takže nechrčí. Pod tou hranicí zvuk nemění.
  limiter = outCtx.createDynamicsCompressor();
  limiter.threshold.value = -1; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.25;
  outGain.connect(listenGain); listenGain.connect(limiter); limiter.connect(outCtx.destination);
  origPctG = clampPct(original);
  origSrc = outCtx.createMediaStreamSource(captureStream);
  origGain = outCtx.createGain(); origGain.gain.value = origPctG / 100;
  voiceCutG = !!cut;
  voiceCut = VoiceCut.create(outCtx, origSrc, voiceCutG, method => report("info", VoiceCut.describe(method)));
  voiceCut.output.connect(origGain); origGain.connect(limiter);
  recordTap = outGain;
  if (record && recordOriginal) {
    recordTap = outCtx.createGain(); recordTap.gain.value = 1;
    origRec = outCtx.createGain(); origRec.gain.value = origPctG / 100;
    outGain.connect(recordTap); voiceCut.output.connect(origRec); origRec.connect(recordTap);
  }

  pendingRecording = !!(record && fullVideo);
  if (record && !fullVideo) await DubRecording.begin(outCtx, recordTap, captureStream);
  if (!record) DubRecording.startSubtitles(outCtx);

  apiKeyG = apiKey; langG = lang || "cs";
  capturing = true; reconnecting = false; reconnectAttempts = 0;
  connectWS();
  report("info", "Zachytávám zvuk karty");
}

function connectWS() {
  const url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(apiKeyG);
  ws = new WebSocket(url);
  const socket = ws;
  clearTimeout(connectionTimer);
  connectionTimer = setTimeout(() => { if (socket === ws && !ready) scheduleReconnect(); }, 20000);
  ws.onopen = () => {
    ws.send(JSON.stringify(setupMessage()));
    report("info", "WS otevřen, posílám setup");
  };
  ws.onmessage = async (ev) => {
    let data = ev.data; if (data instanceof Blob) data = await data.text();
    if (socket !== ws) return;
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if(m.error && sessionOptions && /context.?window.?compression|session.?resumption/i.test(m.error.message||"")){sessionOptions=false;resumeHandle=null;scheduleReconnect();return;}
    if (m.error) {
      const detail = m.error.message || m.error.status || "Neznámá chyba";
      if ([500, 502, 503, 504].includes(m.error.code)) { scheduleReconnect(); return; }   // dočasná chyba služby
      if (!ready) { refused(m.error.code || 0, detail); return; }
      report("err", "API: " + safeError(detail)); void stop(); return;
    }
    if (m.sessionResumptionUpdate) { const update=m.sessionResumptionUpdate; resumeHandle=update.resumable&&update.newHandle ? update.newHandle : null; }
    if (m.setupComplete) { clearTimeout(connectionTimer); ready = true; reconnectAttempts = 0; const queued=inputBacklog; inputBacklog=[]; for(const pcm of queued) onCaptureChunk({pcm}); report("ready", MODEL_NAMES[modelG] + " připraven, streamuji zvuk"); return; }
    if (m.goAway) { report("info", "Obnovuji spojení…"); scheduleReconnect(); return; }
    const sc = m.serverContent; if (!sc) return;
    if (sc.outputTranscription && sc.outputTranscription.text) report("transcript", sc.outputTranscription.text);
    const parts = sc.modelTurn && sc.modelTurn.parts;
    let audioStart, audioEnd;
    if (parts) for (const p of parts) if (p.inlineData && p.inlineData.data) {
      const window = playPcm24(p.inlineData.data);
      if (window) { audioStart = audioStart === undefined ? window.start : Math.min(audioStart,window.start); audioEnd=window.end; }
    }
    if (outCtx && typeof DubRecording !== 'undefined') DubRecording.caption({text:sc.outputTranscription?.text || '',now:outCtx.currentTime,audioStart,audioEnd});
  };
  ws.onerror = () => { if(capturing) scheduleReconnect(); };
  ws.onclose = (e) => {
    const wasReady = ready;
    ready = false;
    if(sessionOptions && /context.?window.?compression|session.?resumption/i.test(e.reason||"")){sessionOptions=false;resumeHandle=null;scheduleReconnect();return;}
    if ([1007, 1008, 1003].includes(e.code)) {
      if (!wasReady && capturing) { refused(e.code, e.reason || ""); return; }
      report("err", "Spojení ukončeno ("+e.code+"): "+safeError(e.reason||"Neplatné nastavení nebo oprávnění.")); void stop(); return;
    }
    if (capturing) scheduleReconnect();
    else report("info", "WS zavřen: " + (e.reason || e.code));
  };
}

/* Nastavení relace podle návodu Live Translate: translationConfig a volitelný speechConfig jsou sourozenci
 * uvnitř generationConfig, volby relace jsou na úrovni setup. */
function setupMessage() {
  const generationConfig = { responseModalities: ["AUDIO"] };
  const voice = modelG === "g4" && !voiceDropped ? voiceG : "";
  if (voice) generationConfig.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } };
  generationConfig.translationConfig = { targetLanguageCode: langG || "cs", echoTargetLanguage: false };
  return { setup: {
    model: MODELS[modelG],
    outputAudioTranscription: {},
    ...(sessionOptions ? {contextWindowCompression:{slidingWindow:{}},sessionResumption:resumeHandle?{handle:resumeHandle}:{}} : {}),
    generationConfig
  } };
}

/* Google odmítl nastavení dřív, než relace začala (odmítnuté nastavení není placená relace).
 * Volitelné části se odebírají po jedné a každá nejvýš jednou; nakonec zbývá dlouho ověřené Gemini 3.5. */
function refused(code, reason) {
  if (!capturing) return;
  const low = String(reason || "").toLowerCase();
  const account = /api.?key|quota|billing/.test(low);
  const usesVoice = modelG === "g4" && voiceG && !voiceDropped;
  const blamesVoice = usesVoice && /voice|speech/.test(low);
  // Zpráva o hlasu často zmiňuje i model („unsupported voice for this model“); na vině je pak hlas, ne model.
  const blamesModel = modelG === "g4" && !account && !blamesVoice && /model/.test(low)
    && /not found|not supported|unsupported|unavailable|not available|does not exist|unknown|no access|not allowed|permission/.test(low);
  if (blamesModel) { fallbackModel(); return; }
  if (account || /permission/.test(low)) { report("err", "Google odmítl klíč nebo účet (" + code + "): " + safeError(reason)); void stop(); return; }
  if (blamesVoice) { dropVoice(); return; }
  if (resumeHandle) { resumeHandle = null; report("info", "Navázání na předchozí relaci Google odmítl; začínám novou."); retune(); return; }
  if (usesVoice && !sessionOptions) { dropVoice(); return; }
  if (sessionOptions) { sessionOptions = false; retune(); return; }
  if (modelG === "g4") { fallbackModel(); return; }
  report("err", "Spojení ukončeno (" + code + "): " + safeError(reason || "Neplatné nastavení nebo oprávnění.")); void stop();
}

function dropVoice() {
  voiceDropped = true;
  report("info", "Hlas „" + voiceG + "“ Google odmítl. Použit výchozí hlas (napodobení mluvčího).");
  retune();
}

function fallbackModel() {
  const hadVoice = voiceG && !voiceDropped;
  modelG = "g35"; sessionOptions = true; resumeHandle = null;
  report("info", "Gemini 4 Live Translate se nepodařilo spustit. Pokračuji s Gemini Live Translate 3.5" + (hadVoice ? ", ten hlas napodobuje podle mluvčího." : "."));
  retune();
}

/* Nové připojení s upraveným nastavením; nepočítá se mezi pokusy o obnovu výpadku. */
function retune() {
  ready = false; reconnecting = true;
  clearTimeout(connectionTimer);
  try { if (ws) { ws.onopen = null; ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } } catch (e) {}
  ws = null;
  report("reconnecting", "Upravuji nastavení relace…");
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => { reconnecting = false; if (capturing) connectWS(); }, 300);
}

function clampDb(db) {
  const value = Math.round(Number(db) || 0);
  return Math.max(GAIN_MIN_DB, Math.min(GAIN_MAX_DB, value));
}
function dbToGain(db) { return Math.pow(10, db / 20); }

/* Změna hlasitosti během dabingu: plynule za zlomek sekundy, bez lupnutí. Nahrávku neovlivní. */
function setListenGain(db) {
  gainDbG = clampDb(db);
  if (!listenGain || !outCtx) return;
  const now = outCtx.currentTime;
  try { listenGain.gain.cancelScheduledValues(now); listenGain.gain.setTargetAtTime(dbToGain(gainDbG), now, 0.04); }
  catch (e) { listenGain.gain.value = dbToGain(gainDbG); }
}

function clampPct(pct) {
  const value = Math.round(Number(pct) || 0);
  return Math.max(0, Math.min(ORIG_MAX_PCT, value));
}

/* Síla původního zvuku pod dabingem, plynule jako hlasitost dabingu. Přimíchaný originál v nahrávce jde stejně. */
function setOriginal(pct) {
  origPctG = clampPct(pct);
  if (!outCtx) return;
  const now = outCtx.currentTime;
  for (const node of [origGain, origRec]) if (node) {
    try { node.gain.cancelScheduledValues(now); node.gain.setTargetAtTime(origPctG / 100, now, 0.04); }
    catch (e) { node.gain.value = origPctG / 100; }
  }
}

function safeError(text) {
  let value = String(text);
  if (apiKeyG) value = value.split(apiKeyG).join("[skryto]");
  return value.replace(/key=[^\s&]+/gi, "key=[skryto]").slice(0, 400);
}

function scheduleReconnect() {
  if (!capturing || reconnecting) return;
  reconnecting = true; ready = false;
  clearTimeout(connectionTimer);
  report("reconnecting", "Obnovuji spojení Gemini…");
  try { if (ws) { ws.onopen = null; ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } } catch (e) {}
  ws = null;
  if (reconnectAttempts >= 6) { void stop(); report("err", "Gemini se opakovaně odpojuje – spusť dabing prosím znovu."); return; }
  const delay = Math.min(600 * Math.pow(2, reconnectAttempts), 8000);
  reconnectAttempts++;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => { reconnecting = false; if (capturing) connectWS(); }, delay);
}

function onCaptureChunk({ pcm }) {
  if (draining || pendingRecording) return;
  if (!(ready && ws && ws.readyState === WebSocket.OPEN)) {
    if(capturing && reconnectAttempts>0) {
      if(inputBacklog.length>=300) {report('err','Spojení nebylo obnoveno včas. Záznam je neúplný.');void stop();return;}
      inputBacklog.push(pcm);
    }
    return;
  }
  const payload = JSON.stringify({ realtimeInput: { audio: { data: b64FromBytes(new Uint8Array(pcm)), mimeType: "audio/pcm;rate=16000" } } });
  ws.send(payload);
}

function playPcm24(b64) {
  lastOutputAt = Date.now();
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
    const startTime=nextTime;
    node.start(startTime);
    nextTime += ab.duration;
    return {start:startTime,end:nextTime};
  } catch (e) { report("err", "play: " + e); }
}

async function stop() {
  let recordingError = null;
  clearTimeout(connectionTimer); inputBacklog=[];
  pendingRecording = false;
  ready = false;
  capturing = false; reconnecting = false; reconnectAttempts = 0;
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  try { if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; ws.close(); } } catch (e) {} ws = null;
  if (typeof DubRecording !== "undefined") { try { await DubRecording.finish(); } catch (e) { recordingError = e; report("err", "Uložení: " + e.message); } }
  if (captureStream) { captureStream.getTracks().forEach((t) => t.stop()); captureStream = null; }
  try { if (outGain) outGain.disconnect(); } catch (e) {} outGain = null;
  try { if (listenGain) listenGain.disconnect(); } catch (e) {} listenGain = null;
  try { if (limiter) limiter.disconnect(); } catch (e) {} limiter = null;
  try { if (voiceCut) voiceCut.dispose(); } catch (e) {} voiceCut = null;
  try { if (origSrc) origSrc.disconnect(); } catch (e) {} origSrc = null;
  try { if (origGain) origGain.disconnect(); } catch (e) {} origGain = null;
  try { if (origRec) origRec.disconnect(); } catch (e) {} origRec = null;
  try { if (recordTap && recordTap !== outGain) recordTap.disconnect(); } catch (e) {} recordTap = null;
  try { if (workletNode) workletNode.disconnect(); } catch (e) {} workletNode = null;
  try { if (srcNode) srcNode.disconnect(); } catch (e) {}
  try { if (inCtx) await inCtx.close(); } catch (e) {} inCtx = null;
  try { if (outCtx) await outCtx.close(); } catch (e) {} outCtx = null;
  if (captureStream) { captureStream.getTracks().forEach((t) => t.stop()); captureStream = null; }
  if (recordingError) throw recordingError;
}

function b64FromBytes(bytes) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function bytesFromB64(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

async function finishFullVideo() {
  draining = true;
  const began = Date.now();
  // Continue receiving the translation; retain the final picture until queued speech ends.
  while (capturing && Date.now() - began < 30000) {
    await new Promise(resolve => setTimeout(resolve, 250));
    if (Date.now() - began >= 5000 && Date.now() - lastOutputAt >= 2500 && (!outCtx || nextTime <= outCtx.currentTime)) break;
  }
  const incomplete = outCtx && nextTime > outCtx.currentTime;
  await stop();
  if (incomplete) throw Error('Překlad nedoběhl do 30 sekund. Záznam může mít zkrácenou poslední větu.');
}
