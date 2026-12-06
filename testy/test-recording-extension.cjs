const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const root=process.cwd(),profile=fs.mkdtempSync(path.join(root,'qa-recording-worklet-'));
 const source=path.resolve('youtube-dabing-cz-0.16.0');
 const context=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],args:['--autoplay-policy=no-user-gesture-required','--disable-extensions-except='+source,'--load-extension='+source]});
 try{
  const external=[];await context.route(/^https?:/,route=>{external.push(route.request().url());return route.abort();});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
  const page=await context.newPage(),issues=[];
  page.on('pageerror',e=>issues.push(e.message));page.on('console',m=>{if(m.text().includes('ScriptProcessorNode'))issues.push(m.text());});
  await page.goto(worker.url().replace('background.js','offscreen.html'));
  const results=await page.evaluate(async()=>{
   const reports=[];report=(kind,text)=>reports.push({kind,text});
   const ctx=new AudioContext({sampleRate:44100});await ctx.resume();
   const gain=ctx.createGain();gain.gain.value=.15;
   const osc=ctx.createOscillator();osc.connect(gain);osc.start();
   const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
   const draw=canvas.getContext('2d');let frame=0;
   const paint=setInterval(()=>{draw.fillStyle=frame++%2?'green':'blue';draw.fillRect(0,0,160,90);},30);
   const stream=canvas.captureStream(30),results=[];
   try{
    for(const suspend of [false,true]){
     DubRecording.configure({name:'AudioWorklet ověření',lang:'cs'});
     await DubRecording.begin(ctx,gain,stream);
     await new Promise(resolve=>setTimeout(resolve,700));
     if(suspend)await ctx.suspend();
     await Promise.all([DubRecording.finish(),DubRecording.finish()]);
     const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('dabing-recordings',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
     const saved=await new Promise((resolve,reject)=>{const req=db.transaction('files').objectStore('files').get('last');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});db.close();
     results.push({suspend,sizes:saved.sizes});
     await RecordingDisk.remove(saved.opfs);
    }
   }finally{osc.stop();clearInterval(paint);stream.getTracks().forEach(track=>track.stop());await ctx.close();}
   return {results,reports};
  });
  for(const result of results.results){assert(result.sizes.mp4>1000);assert(result.sizes.mp3>1000);}
  assert.deepEqual(results.reports.filter(r=>r.kind==='err'),[]);assert.deepEqual(issues,[]);assert.deepEqual(external,[]);
  console.log('PASS: packaged extension origin/CSP loads AudioWorklet; 44.1 kHz recording, repeated start/stop on one context and finishing a suspended context; no deprecated API warnings or external requests.');
 }finally{
  await context.close();
  if(path.dirname(profile)!==root)throw Error('Unsafe test profile cleanup path');
  try{fs.rmSync(profile,{recursive:true,force:true});}catch(e){console.log('Test profile retained: '+path.basename(profile)+' ('+e.code+')');}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
