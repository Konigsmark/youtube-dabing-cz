const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
let stored,downloadedBlob, listeners=[],sent=[];const records=new Map();
const link=()=>({connect(){},disconnect(){},gain:{value:1}});
let moduleLoads=0;
class WorkletNode {
 constructor(ctx,name,options){
  assert.equal(name,'recording-processor');assert.equal(options.channelCountMode,'explicit');
  this.pcm=[];this.closed=false;WorkletNode.latest=this;
  const owner=this;
  const scope=vm.createContext({Int16Array,Math,AudioWorkletProcessor:class{constructor(){this.port={postMessage(data,transfer){const copy=structuredClone(data,{transfer});if(copy.type==='pcm')owner.pcm.push(...new Int16Array(copy.pcm));setImmediate(()=>owner.port.onmessage?.({data:copy}));}}}},registerProcessor(name,type){scope.Processor=type;}});
  vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/recording-worklet.js','utf8'),scope);
  this.impl=new scope.Processor();
  this.port={postMessage:data=>{if(data.type==='stop'&&this.dropStop)return;setImmediate(()=>this.impl.port.onmessage({data}));},close:()=>{this.closed=true;}};
 }
 connect(){} disconnect(){this.disconnected=true;}
 feed(input,length=128){const output=new Float32Array(input?.length||length);this.impl.process([input?[input]:[]],[[output]]);assert(output.every(x=>x===0),'worklet must not add a second audible output');}
}
class Recorder { static isTypeSupported(x){return x.includes('avc1');} state='inactive';start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable({data:new Blob(['fake-video'])});this.onstop();} }
const ctx={currentTime:0,sampleRate:48000,audioWorklet:{async addModule(url){assert.equal(url,'src/recording-worklet.js');moduleLoads++;}},createMediaStreamDestination:()=>({...link(),stream:{getAudioTracks:()=>[{}],getTracks:()=>[{stop(){}}]}}),createGain:link};
class Disk {static saved=new Map();static count=0;constructor(){this.directory='session-'+(++Disk.count);this.sizes={mp4:0,mp3:0};this.parts={mp4:[],mp3:[]};}static async create(){return new Disk()}async append(f,c){this.parts[f].push(c);this.sizes[f]+=c.size??c.byteLength;}async close(){Disk.saved.set(this.directory,this.parts);return {directory:this.directory,sizes:this.sizes}}async abort(){}static async remove(dir){Disk.saved.delete(dir)}static async file(dir,f){return new Blob(Disk.saved.get(dir)[f],{type:f==='mp4'?'video/mp4':'audio/mpeg'})}}
const sandbox={RecordingDisk:Disk,Blob,Uint8Array,Int16Array,Float32Array,Date,setTimeout,clearTimeout,MediaRecorder:Recorder,MediaStream:class{},report(){},URL:{createObjectURL:blob=>{downloadedBlob=blob;return 'blob:test'},revokeObjectURL(){}},chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)},sendMessage:async m=>{sent.push(m);return {ok:true}}}},indexedDB:{open(){const req={};setImmediate(()=>{req.result={close(){},transaction(){const tx={};tx.objectStore=()=>({put(v,key){stored=v;records.set(key,v);setImmediate(()=>tx.oncomplete());return {result:undefined}},get(key){setImmediate(()=>tx.oncomplete());return {result:records.get(key)}}});return tx}};req.onsuccess()});return req}}};
const c=vm.createContext(sandbox);vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/vendor/lame.min.js','utf8'),c);vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/srt.js','utf8'),c);vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/recording.js','utf8'),c);
sandbox.AudioWorkletNode=WorkletNode;sandbox.chrome.runtime.getURL=p=>p;
const ask=m=>new Promise(r=>listeners[0]({target:'offscreen',...m},{},r));
(async()=>{
 c.ctx=ctx;c.gain=link();c.stream={getVideoTracks:()=>[{}]};
 vm.runInContext("DubRecording.configure({name:'Přeložený název [cs]',lang:'cs'})",c);
 await vm.runInContext('DubRecording.begin(ctx,gain,stream)',c);
 await new Promise(setImmediate);
 const firstNode=WorkletNode.latest;
 firstNode.feed(Float32Array.from({length:4096},(_,i)=>i%2?.5:-.5));
 firstNode.feed(null,128);firstNode.feed(new Float32Array([2,-2,0,.25,-.25]));
 assert.equal((await ask({type:'RECORD_STATUS'})).recording,true);
 assert.match((await ask({type:'RECORD_DOWNLOAD',format:'mp3'})).error,/dokonč/);
 vm.runInContext("DubRecording.caption({text:'Příliš žluťoučký kůň.',now:2,audioStart:2,audioEnd:3});ctx.currentTime=4;",c);
 await vm.runInContext('DubRecording.finish()',c);
 assert.equal(firstNode.pcm.length,4229,'full buffer, silent gap and partial tail all survive stop');
 assert.deepEqual(firstNode.pcm.slice(-5),[32767,-32767,0,8192,-8192]);assert(firstNode.pcm.slice(4096,4224).every(x=>x===0));
 assert(firstNode.closed&&firstNode.disconnected,'finished worklet releases port and graph');
 const s=await ask({type:'RECORD_STATUS'});assert.equal(s.recording,false);assert.equal(s.mp4,true);assert.equal(s.mp3,true);
 assert.equal(s.md,true);assert.match(await stored.md.text(),/^# Přeložený název/);assert.match(await stored.md.text(),/Příliš žluťoučký kůň/);assert.equal(stored.md.type,'text/markdown;charset=utf-8');assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'md'})).ok,true);assert.equal(sent.at(-1).filename,'Přeložený název [cs].md');
 assert.equal(s.srt,true);assert.match(await stored.srt.text(),/00:00:02,000 --> 00:00:03,000/);assert.match(await stored.srt.text(),/Příliš žluťoučký kůň/);
 assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'srt'})).ok,true);
 assert.equal(stored.srt.type,'application/x-subrip;charset=utf-8');assert.equal(downloadedBlob.type,stored.srt.type);assert.equal(sent.at(-1).filename,'Přeložený název [cs].srt');
 assert(stored.opfs);assert(stored.sizes.mp4>0);assert(stored.sizes.mp3>0);assert.equal(stored.name,'Přeložený název [cs]');
 assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'mp3'})).ok,true);
 assert.match((await ask({type:'RECORD_DOWNLOAD',format:'exe'})).error,/formát/);
 await vm.runInContext('DubRecording.finish()',c);
 vm.runInContext("ctx.currentTime=10;DubRecording.startSubtitles(ctx,'only-subtitles');DubRecording.caption({text:'Jen titulky.',now:11,audioStart:11,audioEnd:12});ctx.currentTime=13;",c);
 assert.equal((await ask({type:'RECORD_STATUS'})).subtitlesActive,true);
 assert.match((await ask({type:'RECORD_DOWNLOAD',format:'srt'})).error,/dokonč/);
 await vm.runInContext('DubRecording.finish()',c);
 assert.equal((await ask({type:'RECORD_STATUS'})).md,true);assert.match(await stored.md.text(),/Jen titulky/);assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'md'})).ok,true);assert.equal(sent.at(-1).filename,'only-subtitles.md');assert.equal(stored.name,'only-subtitles');assert.equal(stored.mp4,undefined);assert(records.get('last').opfs,'standalone SRT preserves previously recorded media');assert.match(await stored.srt.text(),/00:00:01,000 --> 00:00:02,000/);
 vm.runInContext('DubRecording.startSubtitles(ctx)',c);await vm.runInContext('DubRecording.finish()',c);assert.equal(stored.name,'only-subtitles','empty session preserves completed result');
 const subtitleText=await stored.srt.text();stored.srt=new Blob([subtitleText],{type:'text/plain;charset=utf-8'});
 assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'srt'})).ok,true);assert.equal(sent.at(-1).filename,'only-subtitles.srt');
 assert.equal(downloadedBlob.type,'application/x-subrip;charset=utf-8');assert.equal(await downloadedBlob.text(),subtitleText,'legacy MIME correction preserves subtitle bytes');
 assert.equal(stored.srt.type,'text/plain;charset=utf-8','legacy stored record is not rewritten');
 records.set('last',{name:'starsi-nahravka',mp4:new Blob(['legacy-mp4'],{type:'video/mp4'}),mp3:new Blob(['legacy-mp3'],{type:'audio/mpeg'}),createdAt:Date.now()+10});
 assert.equal((await ask({type:'RECORD_STATUS'})).md,false,'legacy media does not claim a new transcript');assert.match((await ask({type:'RECORD_DOWNLOAD',format:'md'})).error,/Zatím/);
 assert.equal((await ask({type:'RECORD_STATUS'})).mp4,true);assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'mp4'})).ok,true,'legacy IndexedDB video remains downloadable');
 await vm.runInContext('DubRecording.begin(ctx,gain,stream)',c);await vm.runInContext('Promise.all([DubRecording.finish(),DubRecording.finish()])',c);
 assert.equal(moduleLoads,1,'same AudioContext registers worklet once');
 const savedBeforeFailure=records.get('last');
 c.retryCtx={...ctx,audioWorklet:{addModule:()=>Promise.reject(Error('module unavailable'))}};
 await assert.rejects(vm.runInContext('DubRecording.begin(retryCtx,gain,stream)',c),/module unavailable/);
 assert.equal(records.get('last'),savedBeforeFailure,'failed startup preserves previous recording');
 let releaseModule;c.retryCtx.audioWorklet={addModule:()=>new Promise(resolve=>{releaseModule=resolve;})};
 const pending=vm.runInContext('DubRecording.begin(retryCtx,gain,stream)',c);
 await assert.rejects(vm.runInContext('DubRecording.begin(retryCtx,gain,stream)',c),/Předchozí/);
 const stopDuringLoad=vm.runInContext('DubRecording.finish()',c);releaseModule();await pending;await stopDuringLoad;
 assert.equal((await ask({type:'RECORD_STATUS'})).recording,false,'stop waits for startup and cleans up');
 await vm.runInContext('DubRecording.begin(ctx,gain,stream)',c);
 const brokenNode=WorkletNode.latest;brokenNode.dropStop=true;
 const lastGood=records.get('last');await assert.rejects(vm.runInContext('DubRecording.finish()',c),/neodpovídá/);
 assert(brokenNode.closed&&brokenNode.disconnected);assert.equal(records.get('last'),lastGood,'failed drain cannot overwrite good recording');
 await vm.runInContext('DubRecording.begin(ctx,gain,stream)',c);await vm.runInContext('DubRecording.finish()',c);
 console.log('PASS: AudioWorklet PCM conversion, silent gaps, final partial block, repeated sessions, startup/stop race, failed load retry, drain timeout cleanup and recovery');
 console.log('PASS: legacy download compatibility, SRT persists beside media and in subtitles-only mode, empty session preserves result, lifecycle, finalize, persisted blobs, active export blocked, format validation, repeated stop');
})().catch(e=>{console.error(e);process.exitCode=1});

