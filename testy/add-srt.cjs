const fs=require('fs');const base='youtube-dabing-cz-0.16.0/';const edit=(p,f)=>fs.writeFileSync(base+p,f(fs.readFileSync(base+p,'utf8')));
edit('src/offscreen.html',s=>s.replace('<script src="recording.js">','<script src="srt.js"></script><script src="recording.js">'));
edit('src/recording.js',s=>s.replace('let active = null, finishing = null;',`let active = null, finishing = null, subtitleSession = null;
  const makeName = () => 'dabing-' + new Date().toISOString().replace(/[:.]/g, '-');
  function startSubtitles(ctx, name=makeName()) { subtitleSession={ctx,name,timeline:new SrtTimeline(ctx.currentTime)}; }
  function caption(event) { subtitleSession?.timeline.push(event); }
  function takeSubtitles() {
    const session=subtitleSession;subtitleSession=null;
    if(!session)return null;
    const text=session.timeline.toSrt(session.ctx.currentTime-session.timeline.origin);
    return {name:session.name,blob:text?new Blob([text],{type:'text/plain;charset=utf-8'}):null};
  }`).replace("name: 'dabing-' + new Date().toISOString().replace(/[:.]/g, '-')",'name: makeName()').replace('    r.timer = setTimeout(', '    startSubtitles(ctx, r.name);\n    r.timer = setTimeout(').replace('    if (!active) return Promise.resolve();',`    if (!active) {
      const subtitles=takeSubtitles();
      if(!subtitles?.blob)return Promise.resolve();
      finishing=files({name:subtitles.name,srt:subtitles.blob,mp4:null,mp3:null}).finally(()=>{finishing=null;});
      return finishing;
    }`).replace('    const r = active; active = null; clearTimeout(r.timer);','    const r = active; active = null; clearTimeout(r.timer);\n    const subtitles=takeSubtitles();').replace('await files({ name: r.name, mp3:', 'await files({ name: r.name, srt: subtitles?.blob || null, mp3:').replace("'Nahrávka uložena. MP4 a MP3 stáhneš v rozšíření.'", "'Nahrávka uložena. Video, zvuk a dostupné SRT stáhneš v rozšíření.'").replace('return { recording: !!active, finishing: !!finishing,', 'return { recording: !!active, subtitlesActive: !!subtitleSession, finishing: !!finishing, srt: !!saved?.srt?.size,').replace("['mp4', 'mp3']", "['mp4', 'mp3', 'srt']").replace('if (active || finishing) throw', 'if (active || finishing || subtitleSession) throw').replace('return {begin, finish};','return {begin, finish, startSubtitles, caption};'));
edit('src/offscreen.js',s=>s.replace('  if (record && !fullVideo) DubRecording.begin(outCtx, outGain, captureStream);','  if (record && !fullVideo) DubRecording.begin(outCtx, outGain, captureStream);\n  if (!record) DubRecording.startSubtitles(outCtx);').replace('    if (parts) for (const p of parts) if (p.inlineData && p.inlineData.data) playPcm24(p.inlineData.data);',`    let audioStart, audioEnd;
    if (parts) for (const p of parts) if (p.inlineData && p.inlineData.data) {
      const window = playPcm24(p.inlineData.data);
      if (window) { audioStart = audioStart === undefined ? window.start : Math.min(audioStart,window.start); audioEnd=window.end; }
    }
    if (outCtx && typeof DubRecording !== 'undefined') DubRecording.caption({text:sc.outputTranscription?.text || '',now:outCtx.currentTime,audioStart,audioEnd});`).replace('    node.start(nextTime);\n    nextTime += ab.duration;', '    const startTime=nextTime;\n    node.start(startTime);\n    nextTime += ab.duration;\n    return {start:startTime,end:nextTime};'));
edit('src/full-video.js',s=>s.replace('Otevři rozšíření a stáhni MP4 nebo MP3.', 'Otevři rozšíření a stáhni video, zvuk nebo titulky SRT.'));
edit('manifest.json',s=>{const m=JSON.parse(s);m.version='0.20.0';return JSON.stringify(m,null,2)+'\n'});
