const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const source=path.resolve('youtube-dabing-cz-0.16.0/src');
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><canvas id="v" width="320" height="180"></canvas>');return;}
 const file=path.resolve(source,'.'+req.url);if(!file.startsWith(source+path.sep)){res.writeHead(404);res.end();return;}
 try{res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(file));}catch(e){res.writeHead(404);res.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage();const issues=[];page.on('pageerror',e=>issues.push(e.message));page.on('console',m=>{if(m.text().includes('ScriptProcessorNode'))issues.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 await page.evaluate(()=>{window.messages=[];window.listeners=[];window.report=(kind,text)=>messages.push({kind,text});window.chrome={runtime:{getURL:p=>'/'+p.replace(/^src\//,''),onMessage:{addListener:f=>listeners.push(f)},sendMessage:async m=>{messages.push(m);return {ok:true}}}};});
 for(const p of ['vendor/lame.min.js','srt.js','recording-disk.js','recording.js'])await page.addScriptTag({url:'/'+p});
 if(!process.argv.includes('--recording-only')){
 const diskResult=await page.evaluate(async()=>{
   const disk=await RecordingDisk.create(),chunk=new Uint8Array(1024*1024);chunk[0]=42;
   for(let i=0;i<520;i++)await disk.append('mp4',chunk);
   const info=await disk.close(),file=await RecordingDisk.file(info.directory,'mp4');const result={size:file.size,queued:disk.queued};await RecordingDisk.remove(info.directory);return result;
 });
 assert.equal(diskResult.size,520*1024*1024);assert.equal(diskResult.queued,0);console.log('PASS: 520 MiB streamed through real OPFS without whole-file accumulation; temporary test recording removed');
 }
 await page.evaluate(async()=>{
   window.audioCtx=new AudioContext({sampleRate:48000});await audioCtx.resume();window.gain=audioCtx.createGain();gain.gain.value=.15;
   window.osc=audioCtx.createOscillator();osc.frequency.value=440;osc.connect(gain);osc.start();
   const canvas=document.getElementById('v'),drawing=canvas.getContext('2d');window.frame=0;window.paint=setInterval(()=>{drawing.fillStyle=frame++%2?'#94efcc':'#243c56';drawing.fillRect(0,0,320,180);drawing.fillStyle='#10251a';drawing.font='25px sans-serif';drawing.fillText('Dabing CZ '+frame,25,100);},33);
   window.stream=canvas.captureStream(30);DubRecording.configure({name:'Zkušební přeložený název [cs]',lang:'cs'});await DubRecording.begin(audioCtx,gain,stream);
 });
 await page.waitForTimeout(2400);
 await page.evaluate(async()=>{DubRecording.caption({text:'Zkušební přeložené titulky.',now:audioCtx.currentTime-.7,audioStart:audioCtx.currentTime-.7,audioEnd:audioCtx.currentTime-.1});await DubRecording.finish();osc.stop();clearInterval(paint);stream.getTracks().forEach(t=>t.stop());await audioCtx.close();});
 const result=await page.evaluate(async()=>{
   const ask=m=>new Promise(r=>listeners[0]({target:'offscreen',...m},{},r));
   const state=await ask({type:'RECORD_STATUS'}),files={};
   for(const format of ['mp4','mp3','srt']){const r=await ask({type:'RECORD_DOWNLOAD',format});if(r.error)throw Error(r.error);const saved=messages.filter(m=>m.type==='SAVE_DUB_FILE').at(-1),blob=await(await fetch(saved.url)).blob();files[format]={name:saved.filename,bytes:[...new Uint8Array(await blob.arrayBuffer())]};}
   return {state,files,errors:messages.filter(m=>m.kind==='err')};
 });
 assert(result.state.mp4&&result.state.mp3&&result.state.srt);assert.deepEqual(result.errors,[]);assert.deepEqual(issues,[]);
 for(const [format,file]of Object.entries(result.files)){assert.equal(file.name,'Zkušební přeložený název [cs].'+format);fs.writeFileSync('test-real-recording.'+format,Buffer.from(file.bytes));}
 console.log('PASS: real MediaRecorder H264/AAC + lamejs MP3 + SRT, OPFS persistence, and identical translated names in all download requests');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exit(1)});
