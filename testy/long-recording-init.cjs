const fs=require('fs');const base='youtube-dabing-cz-0.16.0/';const edit=(p,f)=>fs.writeFileSync(base+p,f(fs.readFileSync(base+p,'utf8')));
edit('src/background.js',s=>"importScripts('video-title.js');\n"+s.replace('  const recordingSettings = await chrome.storage.sync.get({recordDubbing:false});', '  const metadata = await VideoTitle.translate(msg.title, msg.lang || "cs", msg.apiKey);\n  const recordingSettings = await chrome.storage.sync.get({recordDubbing:false});').replace('streamId, apiKey: msg.apiKey, lang: msg.lang, fullVideo:', 'streamId, apiKey: msg.apiKey, lang: msg.lang, metadata, fullVideo:').replace('filename:msg.filename, saveAs:true','filename:msg.filename, saveAs:true, conflictAction:"uniquify"'));
edit('src/content.js',s=>s.replace('video: () => attachVideo(), id: getVideoId,','video: () => attachVideo(), id: getVideoId, title: getVideoTitle,').replace('type: "GEMINI_START", apiKey:', 'type: "GEMINI_START", title: getVideoTitle(), apiKey:'));
edit('src/full-video.js',s=>s.replace("    if (v.duration > 29 * 60) throw Error('Celý záznam nyní podporuje videa do 29 minut. Delší video by překročilo limit nahrávání.');\n",'').replace("type:'GEMINI_START',apiKey:", "type:'GEMINI_START',title:this.io.title(),apiKey:").replace("Gemini se do 30 sekund nepřipravil.","Gemini se do 60 sekund nepřipravil.").replace(")),30000);", ")),60000);").replace("    if (kind === 'ready') r.resolve?.();", `    if (kind === 'reconnecting' && r.phase === 'playing') {
      r.resumeAfterReconnect=!r.v.paused;r.phase='reconnecting';r.v.pause();this.text='Obnovuji spojení Gemini. Video je pozastavené.';this.io.show(this.text);
    }
    if (kind === 'ready') {
      r.resolve?.();
      if(r.phase==='reconnecting') {r.phase='playing';if(r.resumeAfterReconnect)r.v.play().catch(e=>this.cancel(e.message));this.text='Spojení obnoveno. Pokračuji v dabingu.';}
    }`).replace("        this.text = 'Dabuji celé video:","        if(r.phase === 'playing') this.text = 'Dabuji celé video:"));
edit('src/offscreen.html',s=>s.replace('<script src="recording.js">','<script src="recording-disk.js"></script><script src="recording.js">'));
edit('manifest.json',s=>{let m=JSON.parse(s);m.version='0.21.0';if(!m.permissions.includes('unlimitedStorage'))m.permissions.push('unlimitedStorage');return JSON.stringify(m,null,2)+'\n'});
