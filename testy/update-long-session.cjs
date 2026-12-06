const fs=require('fs');const p='youtube-dabing-cz-0.16.0/src/offscreen.js';let s=fs.readFileSync(p,'utf8');
s=s.replace('let draining = false, lastOutputAt = 0, pendingRecording = false;', 'let draining = false, lastOutputAt = 0, pendingRecording = false;\nlet resumeHandle = null, inputBacklog = [], connectionTimer = null;');
s=s.replace("    try {\n      if (!ready", "    (async () => {\n      if (!ready");
s=s.replace('      DubRecording.begin(outCtx, outGain, captureStream); pendingRecording = false; send({ok:true});\n    } catch(e) { send({error:e.message}); } return;', '      await DubRecording.begin(outCtx, outGain, captureStream); pendingRecording = false; return {ok:true};\n    })().then(send).catch(e => send({error:e.message})); return true;');
s=s.replace('async function start({ streamId, apiKey, lang, record, fullVideo })', 'async function start({ streamId, apiKey, lang, record, fullVideo, metadata })');
s=s.replace('  draining = false; lastOutputAt = 0;', '  draining = false; lastOutputAt = 0; resumeHandle = null; inputBacklog = [];\n  DubRecording.configure(metadata);');
s=s.replace('if (record && !fullVideo) DubRecording.begin', 'if (record && !fullVideo) await DubRecording.begin');
s=s.replace('        outputAudioTranscription: {},', '        outputAudioTranscription: {},\n        contextWindowCompression: { slidingWindow: {} },\n        sessionResumption: resumeHandle ? {handle:resumeHandle} : {},');
s=s.replace('  ws = new WebSocket(url);', '  ws = new WebSocket(url);\n  const socket = ws;\n  clearTimeout(connectionTimer);\n  connectionTimer = setTimeout(() => { if (socket === ws && !ready) scheduleReconnect(); }, 20000);');
s=s.replace('    let data = ev.data; if (data instanceof Blob) data = await data.text();', '    let data = ev.data; if (data instanceof Blob) data = await data.text();\n    if (socket !== ws) return;');
s=s.replace('    if (m.setupComplete) { ready = true; reconnectAttempts = 0; report("ready", "Gemini připraven, streamuji zvuk"); return; }', '    if (m.sessionResumptionUpdate) { const update=m.sessionResumptionUpdate; resumeHandle=update.resumable&&update.newHandle ? update.newHandle : null; }\n    if (m.setupComplete) { clearTimeout(connectionTimer); ready = true; reconnectAttempts = 0; const queued=inputBacklog; inputBacklog=[]; for(const pcm of queued) onCaptureChunk({pcm}); report("ready", "Gemini připraven, streamuji zvuk"); return; }');
s=s.replace('  ws.onerror = () => report("err", "Chyba WebSocketu (klíč/limit?)");', '  ws.onerror = () => { if(capturing) scheduleReconnect(); };');
s=s.replace('    report("err", "Spojení ukončeno (" + e.code + "): " + safeError(e.reason || "Bez podrobností"));\n    if ([1007, 1008, 1003].includes(e.code)) { void stop(); return; }', '    if ([1007, 1008, 1003].includes(e.code)) { report("err", "Spojení ukončeno ("+e.code+"): "+safeError(e.reason||"Neplatné nastavení nebo oprávnění.")); void stop(); return; }');
s=s.replace('  reconnecting = true; ready = false;', '  reconnecting = true; ready = false;\n  clearTimeout(connectionTimer);\n  report("reconnecting", "Obnovuji spojení Gemini…");');
s=s.replace('  if (!(ready && ws && ws.readyState === WebSocket.OPEN)) return;   // během (re)connectu zahoď', `  if (!(ready && ws && ws.readyState === WebSocket.OPEN)) {
    if(capturing && reconnectAttempts>0) {
      if(inputBacklog.length>=300) {report('err','Spojení nebylo obnoveno včas. Záznam je neúplný.');void stop();return;}
      inputBacklog.push(pcm);
    }
    return;
  }`);
s=s.replace('  let recordingError = null;', '  let recordingError = null;\n  clearTimeout(connectionTimer); inputBacklog=[];');
fs.writeFileSync(p,s);
