// Translation artifacts: media streams to OPFS; small metadata and SRT remain in IndexedDB.
const DubRecording = (() => {
  let active=null,beginning=null,finishing=null,subtitleSession=null,metadata=null;
  const workletModules=new WeakMap();
  const downloads=new Map(),retired=new Set();
  const SRT_MIME='application/x-subrip;charset=utf-8';
  function configure(value){metadata=value;}
  const makeName=()=>metadata?.name || 'dabing-'+new Date().toISOString().replace(/[:.]/g,'-');
  function startSubtitles(ctx,name=makeName()){subtitleSession={ctx,name,metadata,timeline:new SrtTimeline(ctx.currentTime)};}
  function caption(event){subtitleSession?.timeline.push(event);}
  function takeSubtitles(){const session=subtitleSession;subtitleSession=null;if(!session)return null;const text=session.timeline.toSrt(session.ctx.currentTime-session.timeline.origin),markdown=session.timeline.toMarkdown(session.metadata?.translatedTitle||session.name,session.metadata?.lang);return {name:session.name,metadata:session.metadata,blob:text?new Blob([text],{type:SRT_MIME}):null,md:markdown?new Blob([markdown],{type:'text/markdown;charset=utf-8'}):null};}
  const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('dabing-recordings',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  async function files(write,key='last'){
    const d=await db();try{return await new Promise((resolve,reject)=>{
      const tx=d.transaction('files',write?'readwrite':'readonly'),store=tx.objectStore('files');const r=write?store.put(write,key):store.get(key);
      tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });}finally{d.close();}
  }
  async function begin(ctx,gain,stream){
    if(active||beginning||finishing)throw Error('Předchozí nahrávka se ještě ukládá.');
    beginning=beginRecording(ctx,gain,stream).finally(()=>{beginning=null;});
    return beginning;
  }
  async function beginRecording(ctx,gain,stream){
    const mime=['video/mp4;codecs=avc1.42001E,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2'].find(x=>MediaRecorder.isTypeSupported(x));
    if(!mime)throw Error('Tento prohlížeč neumí nahrávat MP4 (H.264/AAC). Aktualizujte Chrome.');
    if(!stream.getVideoTracks().length)throw Error('Chybí obraz karty pro MP4.');
    if(!workletModules.has(ctx)){
      const module=ctx.audioWorklet.addModule(chrome.runtime.getURL('src/recording-worklet.js')).catch(e=>{workletModules.delete(ctx);throw e;});
      workletModules.set(ctx,module);
    }
    await workletModules.get(ctx);
    const disk=await RecordingDisk.create();
    const r={ctx,gain,disk,mp3Batch:[],mp3Bytes:0,error:'',name:makeName(),metadata};
    const failed=e=>{if(!r.error){r.error='Nahrávání: '+e.message;r.rejectDrain?.(e);report('err',r.error);void finish().catch(()=>{});}};
    const write=(format,chunk)=>{void disk.append(format,chunk).catch(failed);};
    const flushMp3=()=>{if(!r.mp3Bytes)return;write('mp3',new Blob(r.mp3Batch,{type:'audio/mpeg'}));r.mp3Batch=[];r.mp3Bytes=0;};
    try{
      const dest=r.dest=ctx.createMediaStreamDestination();
      const processor=r.processor=new AudioWorkletNode(ctx,'recording-processor',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'});
      const silent=r.silent=ctx.createGain();silent.gain.value=0;
      r.encoder=new lamejs.Mp3Encoder(1,ctx.sampleRate,128);
      r.recorder=new MediaRecorder(new MediaStream([...stream.getVideoTracks(),...dest.stream.getAudioTracks()]),{mimeType:mime,videoBitsPerSecond:2500000});
      r.recorder.ondataavailable=e=>{if(e.data.size)write('mp4',e.data);};
      r.recorder.onerror=e=>failed(e.error||Error('Chyba záznamu MP4'));
      r.stopped=new Promise(resolve=>{r.recorder.onstop=resolve;});
      processor.onprocessorerror=()=>failed(Error('Chyba zpracování zvuku pro MP3'));
      processor.port.onmessage=({data})=>{
        if(r.disposed)return;
        if(data.type==='stopped'){r.resolveDrain?.();return;}
        if(data.type!=='pcm'||r.error)return;
        try{
          const pcm=new Int16Array(data.pcm);
          const bytes=r.encoder.encodeBuffer(pcm);if(bytes.length){r.mp3Batch.push(new Uint8Array(bytes));r.mp3Bytes+=bytes.length;if(r.mp3Bytes>=65536)flushMp3();}
        }catch(e){failed(e);}
      };
      gain.connect(dest);gain.connect(processor);processor.connect(silent);silent.connect(ctx.destination);
      active=r;r.flushMp3=flushMp3;r.recorder.start(1000);processor.port.postMessage({type:'start'});startSubtitles(ctx,r.name);
    }catch(e){
      active=null;if(r.recorder?.state==='recording')r.recorder.stop();dispose(r);await disk.abort();throw e;
    }
  }
  function dispose(r){
    r.disposed=true;
    if(r.processor){r.processor.port.onmessage=null;r.processor.onprocessorerror=null;r.processor.port.close();r.processor.disconnect();try{r.gain.disconnect(r.processor);}catch(_){}}
    r.silent?.disconnect();
    if(r.dest){try{r.gain.disconnect(r.dest);}catch(_){}r.dest.stream.getTracks().forEach(t=>t.stop());}
  }
  async function drainPcm(r){
    let timer;
    try{
      if(r.error)throw Error(r.error);
      await new Promise((resolve,reject)=>{
        r.resolveDrain=resolve;r.rejectDrain=reject;
        timer=setTimeout(()=>reject(Error('Zpracování posledního zvuku MP3 neodpovídá.')),3000);
        r.processor.port.postMessage({type:'stop'});
      });
    }finally{clearTimeout(timer);r.resolveDrain=null;r.rejectDrain=null;}
  }
  function finish(){
    if(finishing)return finishing;
    if(beginning)return beginning.then(()=>finish(),()=>{});
    if(!active){
      const subtitles=takeSubtitles();if(!subtitles?.blob&&!subtitles?.md)return Promise.resolve();
      finishing=files({name:subtitles.name,metadata:subtitles.metadata,srt:subtitles.blob,md:subtitles.md,createdAt:Date.now()},'lastText').finally(()=>{finishing=null;});return finishing;
    }
    const r=active;active=null;const subtitles=takeSubtitles();
    finishing=(async()=>{
      if(r.recorder.state!=='inactive')r.recorder.stop();
      try{await Promise.all([r.stopped,drainPcm(r)]);}finally{dispose(r);}
      const tail=r.encoder.flush();if(tail.length){r.mp3Batch.push(new Uint8Array(tail));r.mp3Bytes+=tail.length;}r.flushMp3();
      const stored=await r.disk.close();
      if(r.error)throw Error(r.error);
      const previous=await files();
      await files({name:r.name,metadata:r.metadata,createdAt:Date.now(),srt:subtitles?.blob||null,md:subtitles?.md||null,opfs:stored.directory,sizes:stored.sizes});
      if(previous?.opfs && previous.opfs!==stored.directory){if([...downloads.values()].includes(previous.opfs))retired.add(previous.opfs);else await RecordingDisk.remove(previous.opfs);}
      report('info','Nahrávka je uložená. MP4, MP3, SRT a přepis MD stáhnete v rozšíření.');
    })().catch(async e=>{await r.disk.abort();report('err','Uložení nahrávky: '+e.message);throw e;}).finally(()=>{finishing=null;});
    return finishing;
  }
  const size=(saved,format)=>saved?.sizes?.[format]||saved?.[format]?.size||0;
  async function status(){
    const saved=await files(),text=await files(undefined,'lastText');
    const latest=text&&(text.createdAt||0)>(saved?.createdAt||0)?text:saved;
    return {srtSeparate:!!(latest===text&&saved),recording:!!active,subtitlesActive:!!subtitleSession,finishing:!!(beginning||finishing),srt:!!latest?.srt?.size,md:!!latest?.md?.size,mp4:!!size(saved,'mp4'),mp3:!!size(saved,'mp3'),name:active?.name||latest?.name||saved?.name,error:saved?.error,bytes:active?active.disk.sizes.mp4+active.disk.sizes.mp3:0};
  }
  async function download(format){
    if(!['mp4','mp3','srt','md'].includes(format))throw Error('Neznámý formát');
    if(active||beginning||finishing||subtitleSession)throw Error('Nejdřív dokončete nahrávání nebo zastavte dabing.');
    let saved=await files();
    if(['srt','md'].includes(format)){const text=await files(undefined,'lastText');if(text&&(text.createdAt||0)>(saved?.createdAt||0))saved=text;}
    const blob=saved?.opfs&&['mp4','mp3'].includes(format)?await RecordingDisk.file(saved.opfs,format):saved?.[format];
    if(!blob?.size)throw Error('Zatím není uložený soubor v tomto formátu.');
    // Older SRT blobs used text/plain, causing Chrome to replace .srt in Save As.
    const downloadBlob=format==='srt'?blob.slice(0,blob.size,SRT_MIME):blob;
    const url=URL.createObjectURL(downloadBlob);downloads.set(url,saved.opfs);
    let result;try{result=await chrome.runtime.sendMessage({type:'SAVE_DUB_FILE',url,filename:saved.name+'.'+format});}catch(e){URL.revokeObjectURL(url);downloads.delete(url);throw e;}
    if(result?.error){URL.revokeObjectURL(url);throw Error(result.error);}return result;
  }
  chrome.runtime.onMessage.addListener((m,sender,send)=>{
    if(m.target!=='offscreen'||!m.type?.startsWith('RECORD_'))return;
    if(m.type==='RECORD_RELEASE_URL'){URL.revokeObjectURL(m.url);const dir=downloads.get(m.url);downloads.delete(m.url);if(retired.has(dir)&&![...downloads.values()].includes(dir)){retired.delete(dir);void RecordingDisk.remove(dir);}send({ok:true});return;}
    const action=m.type==='RECORD_STATUS'?status:m.type==='RECORD_FINISH'?finish:m.type==='RECORD_DOWNLOAD'?()=>download(m.format):null;
    if(!action)return;Promise.resolve().then(action).then(v=>send(v||{ok:true})).catch(e=>send({error:e.message}));return true;
  });
  return {begin,finish,startSubtitles,caption,configure};
})();
