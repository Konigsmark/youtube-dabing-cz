const fs=require('fs');const base='youtube-dabing-cz-0.16.0/';const edit=(p,f)=>fs.writeFileSync(base+p,f(fs.readFileSync(base+p,'utf8')));
edit('src/popup.js',s=>s.replace("    $('recordFinish').disabled = !s.recording || s.finishing;", "    let fullRunning = false;\n    try { const t=await activeTab(); const full=await chrome.tabs.sendMessage(t.id,{type:'DABING_FULL_STATUS'}); fullRunning=!!full?.running; } catch(e) {}\n    $('recordFinish').disabled = !s.recording || s.finishing || fullRunning;"));
// Keep recordings' save failures visible to callers instead of acknowledging success.
edit('src/offscreen.js',s=>{
 const a=s.indexOf('async function stop() {'),b=s.indexOf('\nfunction b64FromBytes',a);
 let part=s.slice(a,b).replace('  pendingRecording = false;','  let recordingError = null;\n  pendingRecording = false;');
 const line='  if (typeof DubRecording !== "undefined") { try { await DubRecording.finish(); } catch (e) { report("err", "Uložení: " + e.message); } }';
 part=part.replace(line,'  if (typeof DubRecording !== "undefined") { try { await DubRecording.finish(); } catch (e) { recordingError = e; report("err", "Uložení: " + e.message); } }');
 part=part.replace(line+'\n','');
 part=part.replace(/\n}\s*$/, '\n  if (recordingError) throw recordingError;\n}\n');
 return s.slice(0,a)+part+s.slice(b);
});
