const fs=require('fs');const base='youtube-dabing-cz-0.16.0/';const edit=(p,f)=>fs.writeFileSync(base+p,f(fs.readFileSync(base+p,'utf8')));
edit('manifest.json',s=>{let m=JSON.parse(s);m.version='0.18.0';m.content_scripts[0].js=['src/full-video.js','src/content.js'];return JSON.stringify(m,null,2)+'\n'});
edit('src/content.js',s=>s.replace('  chrome.runtime.onMessage.addListener((msg, _s, send) => {',`  const fullVideo = new FullVideoDubbing({
    video: () => attachVideo(), id: getVideoId,
    ad: () => !!document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting'),
    settings: async () => { await loadSettings(); return settings; },
    send: msg => chrome.runtime.sendMessage(msg), show: toast,
    active: value => { active = value; activeEngine = value ? 'gemini' : null; updateButtons(); }
  });
  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg?.type === 'DABING_FULL_START') {
      if (active || fullVideo.run) { send({error:'Nejdřív zastav současný dabing.'}); return; }
      fullVideo.start().then(()=>send({ok:true,active})).catch(e=>send({error:e.message})); return true;
    }
    if (msg?.type === 'DABING_FULL_STATUS') { send(fullVideo.status()); return; }
    if (msg?.type === 'DABING_FULL_CANCEL') { fullVideo.cancel().then(()=>send({ok:true})); return true; }
`).replace('    if (msg && msg.type === "DABING_GEMINI_STATUS") {','    if (msg && msg.type === "DABING_GEMINI_STATUS") {\n      fullVideo.signal(msg.kind, msg.text);').replace('  function onEnded() {\n    if (!active) return;', '  function onEnded() {\n    if (fullVideo.run || !active) return;').replace('  function enableGemini() {','  function enableGemini() {\n    attachVideo();').replace('  function disable() {','  function disable() {\n    if (fullVideo.run) { void fullVideo.cancel(); return; }').replace('  function toggle() { return active ? disable() : enable(); }','  function toggle() { return active || fullVideo.run ? disable() : enable(); }').replace('    if (settings.enabled && getVideoId())', '    if (!fullVideo.run && settings.enabled && getVideoId())'));
edit('src/background.js',s=>s.replace('record: recordingSettings.recordDubbing','record: msg.fullVideo || recordingSettings.recordDubbing').replace('  chrome.runtime.sendMessage({ target: "offscreen", type: "GEMINI_OFFSCREEN_START"','  const started = await chrome.runtime.sendMessage({ target: "offscreen", type: "GEMINI_OFFSCREEN_START"').replace('  return { ok: true };\n}\nasync function stopGemini()', '  if (started?.error) throw Error(started.error);\n  return { ok: true };\n}\nasync function stopGemini()').replace('  if (msg.type === "GEMINI_STOP")', `  if (msg.type === 'GEMINI_FINISH_FULL') {
    chrome.runtime.sendMessage({target:'offscreen',type:'GEMINI_OFFSCREEN_FINISH'}).then(send).catch(e=>send({error:e.message})); return true;
  }
  if (msg.type === "GEMINI_STOP")`));
edit('src/offscreen.js',s=>s.replace('let srcRate = 48000;','let srcRate = 48000;\nlet draining = false, lastOutputAt = 0;').replace('  if (msg.type === "GEMINI_OFFSCREEN_START") start(msg).catch(async (e) => { await stop(); report("err", String(e)); });','  if (msg.type === "GEMINI_OFFSCREEN_START") { start(msg).then(() => send?.({ok:true})).catch(async (e) => { await stop(); report("err", String(e)); send?.({error:String(e)}); }); return true; }\n  if (msg.type === "GEMINI_OFFSCREEN_FINISH") { finishFullVideo().then(() => send({ok:true})).catch(e => send({error:e.message})); return true; }').replace('  await stop();\n  const gum', '  await stop();\n  draining = false; lastOutputAt = 0;\n  const gum').replace('report("info", "Gemini připraven, streamuji zvuk")', 'report("ready", "Gemini připraven, streamuji zvuk")').replace('  if (!(ready && ws', '  if (draining) return;\n  if (!(ready && ws').replace('function playPcm24(b64) {\n  try {', 'function playPcm24(b64) {\n  lastOutputAt = Date.now();\n  try {'));
edit('src/offscreen.js',s=>s+`\nasync function finishFullVideo() {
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
}\n`);
edit('src/recording.js',s=>s.replace("report('info', 'Nahrávka dosáhla 512 MB; dokončuji ukládání.')", "report('record_limit', 'Nahrávka dosáhla 512 MB; uložen je částečný záznam.')").replace("report('info', 'Dosažen limit 30 minut nahrávky.')", "report('record_limit', 'Dosažen limit 30 minut; uložen je částečný záznam.')"));
edit('src/popup.html',s=>s.replace('    <div class="row"><button id="toggle"',`    <div class="row"><button id="fullVideo" class="btn-primary">Dabing celého videa</button></div>
    <small class="hint">Jedním kliknutím: od začátku → český dabing → MP4 a MP3. Gemini klíč je nutný. Videa do 29 minut, rychlost 1×. Nech kartu otevřenou; reklama nebo změna videa záznam přeruší.</small>
    <p id="fullStatus" class="status" role="status"></p>
    <div class="row"><button id="toggle"`));
edit('src/popup.js',s=>s+`\nasync function refreshFullVideo() {
  try {
    const t=await activeTab();
    const s=await chrome.tabs.sendMessage(t.id,{type:'DABING_FULL_STATUS'});
    $('fullVideo').textContent=s.running ? 'Zastavit dabing celého videa' : 'Dabing celého videa';
    $('fullVideo').dataset.running=String(!!s.running);
    if (s.text) $('fullStatus').textContent=s.text;
  } catch(e) {}
}
$('fullVideo').addEventListener('click', async()=>{
  $('fullVideo').disabled=true;
  $('fullStatus').textContent='Připravuji…';
  try {
    const t=await activeTab();
    const type=$('fullVideo').dataset.running==='true' ? 'DABING_FULL_CANCEL' : 'DABING_FULL_START';
    const r=await chrome.tabs.sendMessage(t.id,{type});
    if(r?.error) throw Error(r.error);
    await refreshFullVideo();
  } catch(e) { $('fullStatus').textContent=e.message || 'Obnov kartu YouTube a zkus to znovu.'; }
  finally { $('fullVideo').disabled=false; }
});
refreshFullVideo(); setInterval(refreshFullVideo,1000);\n`);
