const fs = require('fs');
const root = 'youtube-dabing-cz-0.16.0/';
function edit(p, f) { const path=root+p; fs.writeFileSync(path, f(fs.readFileSync(path,'utf8'))); }
edit('src/offscreen.html', s=>s.replace('<script src="offscreen.js">','<script src="vendor/lame.min.js"></script><script src="recording.js"></script><script src="offscreen.js">'));
edit('src/offscreen.js', s=>s.replace(' * BEZ nahrávání a ukládání souborů – pouze živý dabing.', ' * Volitelný místní záznam MP4 a MP3.').replace('async function start({ streamId, apiKey, lang })','async function start({ streamId, apiKey, lang, record })').replace('  captureStream = await navigator', '  if (record) gum.video = { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: streamId, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } };\n  captureStream = await navigator').replace('  apiKeyG = apiKey;', '  if (record) DubRecording.begin(outCtx, outGain, captureStream);\n\n  apiKeyG = apiKey;').replace('  if (captureStream) { captureStream.getTracks()', '  if (typeof DubRecording !== "undefined") await DubRecording.finish();\n  if (captureStream) { captureStream.getTracks()'));
edit('src/offscreen.js', s=>s.replace('  if (msg.type === "GEMINI_OFFSCREEN_STOP") stop();','  if (msg.type === "GEMINI_OFFSCREEN_STOP") { stop().then(() => arguments); }'));
// use asynchronous acknowledgement so recording finalization completes before capture reset
edit('src/offscreen.js', s=>s.replace('addListener((msg) => {','addListener((msg, sender, send) => {').replace('stop().then(() => arguments);','stop().then(() => send({ok:true})).catch(e => send({error:String(e)})); return true;'));
edit('src/background.js', s=>s.replace('  await stopGemini();', '  const recordingSettings = await chrome.storage.sync.get({recordDubbing:false});\n  await stopGemini();').replace('lang: msg.lang });','lang: msg.lang, record: recordingSettings.recordDubbing });').replace('try { chrome.runtime.sendMessage({ target: "offscreen", type: "GEMINI_OFFSCREEN_STOP" }); }','try { if (await hasOffscreen()) await chrome.runtime.sendMessage({ target: "offscreen", type: "GEMINI_OFFSCREEN_STOP" }); }'));
edit('src/background.js', s=>s+`\nchrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg.type === 'SAVE_DUB_FILE' && sender.url === chrome.runtime.getURL('src/offscreen.html')) {
    if (!msg.url.startsWith('blob:chrome-extension://' + chrome.runtime.id + '/')) { send({error:'Neplatný soubor'}); return; }
    chrome.downloads.download({url:msg.url, filename:msg.filename, saveAs:true}).then(id=>send({ok:true,id})).catch(e=>send({error:e.message})); return true;
  }
  if (msg.type === 'RECORD_REQUEST') {
    if (!['RECORD_STATUS','RECORD_FINISH','RECORD_DOWNLOAD'].includes(msg.action)) return;
    ensureOffscreen().then(()=>chrome.runtime.sendMessage({target:'offscreen',type:msg.action,format:msg.format})).then(send).catch(e=>send({error:e.message})); return true;
  }
});\n`);
edit('manifest.json', s=> {const m=JSON.parse(s);m.version='0.17.0';m.minimum_chrome_version='126';m.permissions.push('downloads');return JSON.stringify(m,null,2)+'\n';});
edit('src/popup.html', s=>s.replace('    <div class="row"><button id="more"', `    <section class="row">
      <label><input type="checkbox" id="recordDubbing"> Nahrávat dabing do MP4 a MP3</label>
      <small class="hint">Použij engine Google (Gemini Live). Zapni před spuštěním dabingu. Zaznamenává obraz celé karty a přeložený hlas od spuštění, včetně pauz. Pro celé video přehrávej od začátku, ideálně na celou obrazovku. Limit 30 minut / 512 MB.</small>
      <button id="recordFinish" class="btn-secondary" disabled>Dokončit nahrávku</button>
      <button id="downloadMp4" class="btn-secondary" disabled>Stáhnout video MP4 s dabingem</button>
      <button id="downloadMp3" class="btn-secondary" disabled>Stáhnout překlad MP3</button>
      <p id="recordStatus" class="status" role="status"></p>
      <small class="hint">Poslední dokončená nahrávka zůstane uložená v prohlížeči. Další ji nahradí. Stažené soubory zůstanou zachované.</small>
    </section>
    <div class="row"><button id="more"`));
edit('src/popup.js', s=>s.replace('  enabled:false,', '  recordDubbing:false, enabled:false,').replace('    targetLang: $("lang").value,', '    recordDubbing: $("recordDubbing").checked, targetLang: $("lang").value,').replace('  $("lang").value = s.targetLang;', '  $("recordDubbing").checked = s.recordDubbing;\n  $("recordDubbing").addEventListener("change", save);\n  $("lang").value = s.targetLang;'));
edit('src/popup.js', s=>s+`\nasync function recordingRequest(action, format) {
  const result = await chrome.runtime.sendMessage({type:'RECORD_REQUEST',action,format});
  if (result?.error) throw Error(result.error);
  return result || {};
}
async function refreshRecording() {
  try {
    const s = await recordingRequest('RECORD_STATUS');
    $('recordFinish').disabled = !s.recording || s.finishing;
    $('downloadMp4').disabled = !s.mp4 || s.recording || s.finishing;
    $('downloadMp3').disabled = !s.mp3 || s.recording || s.finishing;
    $('recordStatus').textContent = s.recording ? 'Nahrávání běží.' : s.finishing ? 'Dokončuji soubory…' : s.name ? 'Připraveno ke stažení: ' + s.name : 'Zatím není uložená nahrávka.';
  } catch (e) { $('recordStatus').textContent = e.message; }
}
for (const [id, action, format] of [['recordFinish','RECORD_FINISH'],['downloadMp4','RECORD_DOWNLOAD','mp4'],['downloadMp3','RECORD_DOWNLOAD','mp3']]) {
  $(id).addEventListener('click', async () => {
    $(id).disabled = true;
    try { await recordingRequest(action,format); await refreshRecording(); }
    catch(e) { await refreshRecording(); $('recordStatus').textContent = e.message; }
  });
}
refreshRecording();
setInterval(refreshRecording, 2000);\n`);
