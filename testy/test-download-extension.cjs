const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const root=process.cwd(),profile=fs.mkdtempSync(path.join(root,'qa-download-profile-'));
 const output=path.join(root,'qa-subtitle-downloads');fs.mkdirSync(output,{recursive:true});
 fs.mkdirSync(path.join(profile,'Default'));fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({download:{default_directory:output,prompt_for_download:false},savefile:{default_directory:output}}));
 const context=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,acceptDownloads:true,
  ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+path.join(root,'youtube-dabing-cz-0.16.0'),'--load-extension='+path.join(root,'youtube-dabing-cz-0.16.0')]});
 try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
  const page=await context.newPage(),exceptions=[];page.on('pageerror',e=>exceptions.push(e.message));
  const cdp=await context.newCDPSession(page);
  // CDP allow/allowAndName bypasses Chrome's extension filename selection.
  // Use the browser's normal download path; only suppress the native Save As UI.
  await cdp.send('Browser.setDownloadBehavior',{behavior:'default',eventsEnabled:true});
  await worker.evaluate(()=>{const download=chrome.downloads.download.bind(chrome.downloads);chrome.downloads.download=options=>download({...options,saveAs:false});});
  await page.goto(worker.url().replace('background.js','offscreen.html'));
  await page.evaluate(async()=>{
   const clock={currentTime:0};DubRecording.configure({name:'Přeložený název [cs]',translatedTitle:'Přeložený název',lang:'cs'});
   DubRecording.startSubtitles(clock);DubRecording.caption({text:'Příliš žluťoučký kůň.',now:1,audioStart:1,audioEnd:2});clock.currentTime=3;
   await DubRecording.finish();
  });
  for(const legacy of [false,true]){
   if(legacy)await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('dabing-recordings',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite'),store=tx.objectStore('files'),r=store.get('lastText');
     r.onsuccess=()=>{const record=r.result;record.name='Starší titulky [cs]';record.srt=record.srt.slice(0,record.srt.size,'text/plain;charset=utf-8');store.put(record,'lastText');};
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });}finally{db.close();}
   });
   const result=await worker.evaluate(()=>chrome.runtime.sendMessage({target:'offscreen',type:'RECORD_DOWNLOAD',format:'srt'}));
   assert.equal(result?.ok,true,JSON.stringify(result));
   const item=await worker.evaluate(async id=>{
    const until=Date.now()+10000;
    while(Date.now()<until){const [item]=await chrome.downloads.search({id});if(item?.state==='complete'||item?.state==='interrupted')return item;await new Promise(r=>setTimeout(r,100));}
    throw Error('Download completion timeout');
   },result.id);
   assert.equal(item.state,'complete',JSON.stringify(item));
   const body=fs.readFileSync(item.filename,'utf8');
   assert.match(body,/^1\r?\n00:00:01,000 --> 00:00:02,000\r?\nPříliš žluťoučký kůň\./);
   assert.equal(path.extname(item.filename),'.srt');
   assert.match(path.basename(item.filename),legacy?/^Starší titulky \[cs\]/:/^Přeložený název \[cs\]/);
   assert.equal(item.mime.split(';')[0],'application/x-subrip');
   console.log(JSON.stringify({legacy,filename:path.basename(item.filename),mime:item.mime,state:item.state}));
  }
  assert.deepEqual(exceptions,[]);
  console.log('PASS: real extension downloads, SRT filename and UTF-8 timed text, current and legacy stored subtitles.');
 }finally{
  await context.close();
  const resolved=path.resolve(profile);if(path.dirname(resolved)!==root||!path.basename(resolved).startsWith('qa-download-profile-'))throw Error('Unexpected test profile path');
  try{fs.rmSync(resolved,{recursive:true,maxRetries:3,retryDelay:100});}catch(e){console.log('Temporary profile retained: '+resolved+' ('+e.code+')');}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
