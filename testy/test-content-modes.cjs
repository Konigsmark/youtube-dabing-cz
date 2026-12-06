const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:700}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:'<title>Test video - YouTube</title><div class="html5-video-player"><video></video><span class="ytp-caption-segment"></span><div class="ytp-right-controls"><button class="ytp-subtitles-button">CC</button></div></div><ytd-watch-metadata><div id="top-level-buttons-computed"><button>Share</button></div></ytd-watch-metadata>'}));
  await page.addInitScript(()=>{
    window.store={geminiKey:'fake',azureKey:'fake-azure',azureRegion:'westeurope'};window.messages=[];window.storageHandlers=[];window.messageHandlers=[];window.builtinCalls=0;
    window.failStart=false;window.cloudError=false;window.startGate=null;
    window.chrome={storage:{onChanged:{addListener:f=>storageHandlers.push(f)},sync:{get:(defaults,cb)=>{const value={...defaults,...store};if(cb)cb(value);return Promise.resolve(value);}}},runtime:{getURL:()=> 'data:text/javascript,',onMessage:{addListener:f=>messageHandlers.push(f)},sendMessage:(m,cb)=>{
      messages.push(m);const work=(async()=>{
        if(m.type==='GEMINI_START'){if(startGate)await startGate;return failStart?{error:'Gemini test failure'}:{ok:true};}
        if(['AZURE_TTS','ELEVEN_TTS'].includes(m.type))return cloudError?{error:'Cloud test failure'}:{error:'No fixture audio'};
        return {ok:true};
      })();if(cb)work.then(cb);return work;
    }}};
    window.changeSettings=delta=>{const changes={};for(const [key,value]of Object.entries(delta)){changes[key]={oldValue:store[key],newValue:value};store[key]=value;}storageHandlers.forEach(f=>f(changes,'sync'));};
    window.ask=type=>new Promise(resolve=>messageHandlers.forEach(f=>f({type},{},resolve)));
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:()=>builtinCalls++,cancel(){},pause(){},resume(){}}});
    window.addEventListener('message',e=>{if(e.data?.__dabing==='req')window.postMessage({__dabing:'res',id:e.data.id,tracks:[{}]},'*');});
  });
  await page.goto('https://www.youtube.com/watch?v=test1234567');
  await page.addStyleTag({content:'.html5-video-player{background:#111}.ytp-right-controls{display:inline-flex;align-items:center;height:48px;padding:0 12px}.ytp-button,.ytp-subtitles-button{background:transparent;border:0;color:white;height:48px}'});
  await page.addStyleTag({content:fs.readFileSync('youtube-dabing-cz-0.16.0/src/content.css','utf8')});
  // Actual YouTube modern-icon styling observed in the user's Chrome.
  await page.addStyleTag({content:'.ytp-right-controls .ytp-button svg{padding:12px}'});
  await page.addScriptTag({content:fs.readFileSync('youtube-dabing-cz-0.16.0/src/full-video.js','utf8')});
  await page.addScriptTag({content:fs.readFileSync('youtube-dabing-cz-0.16.0/src/content.js','utf8')});
  const action=page.locator('#dabing-cz-actionbtn');
  // Find the actual player control even if its stable id changes.
  const control=page.locator('.ytp-right-controls .dabing-cz-button');
  await control.waitFor();assert.equal(await control.innerText(),'DAB');
  const checkIcon=async()=>assert(await control.locator('svg path').first().evaluate(el=>el.getBoundingClientRect().width>=5),'speaker drawing remains visible despite YouTube SVG padding');
  await checkIcon();
  assert.equal(await control.evaluate(el=>el.nextElementSibling?.classList.contains('ytp-subtitles-button')),true,'Dab is immediately left of CC');
  assert.match(await control.getAttribute('title'),/Spustit Gemini Live Translate 3.5/);
  await action.waitFor();assert.equal(await action.innerText(),'DAB');
  assert.match(await action.getAttribute('title'),/Spustit Gemini Live Translate 3.5/);
  await action.click();await page.waitForFunction(async()=>{const s=await ask('DABING_STATUS');return s.active&&!s.changingMode;});
  assert.equal(await action.innerText(),'DAB');assert.equal(await action.getAttribute('aria-pressed'),'true');
  assert.match(await action.getAttribute('title'),/Vypnout Gemini Live Translate 3.5/);
  assert.equal(await page.evaluate(()=>messages.filter(m=>m.type==='GEMINI_START').length),1,'default matches settings UI, not auto captions');
  await page.evaluate(()=>changeSettings({ttsEngine:'builtin'}));
  await page.waitForFunction(async()=>{const s=await ask('DABING_STATUS');return s.active&&s.engine==='builtin'&&!s.changingMode;});
  assert.equal(await control.innerText(),'DAB');assert.match(await control.getAttribute('title'),/Hlas prohlížeče/);assert(await page.evaluate(()=>messages.some(m=>m.type==='GEMINI_STOP')));
  assert.equal(await action.innerText(),'DAB');assert.match(await action.getAttribute('title'),/Hlas prohlížeče/);
  await page.evaluate(()=>changeSettings({ttsEngine:'gemini',targetLang:'de'}));
  await page.waitForFunction(async()=>{const s=await ask('DABING_STATUS');return s.active&&s.engine==='gemini'&&!s.changingMode;});
  assert.equal(await page.evaluate(()=>messages.filter(m=>m.type==='GEMINI_START').at(-1).lang),'de');
  assert.equal(await action.innerText(),'DAB');assert.match(await action.getAttribute('title'),/Gemini Live Translate 3.5 \(DE\)/);
  assert.equal(await control.innerText(),'DAB');assert.match(await control.getAttribute('title'),/Vypnout Gemini Live Translate 3.5 \(DE\)/);
  assert.equal(await control.getAttribute('aria-pressed'),'true');
  await checkIcon();
  assert.equal(await control.locator('svg path').nth(1).evaluate(el=>getComputedStyle(el).fill),'none','active sound waves preserve their original outline');
  await page.locator('.ytp-right-controls').screenshot({path:'ui-0.22.7-dab-cc.png'});
  await control.click();await page.waitForFunction(async()=>!(await ask('DABING_STATUS')).active);
  await page.evaluate(()=>changeSettings({ttsEngine:'azure',azureKey:''}));
  await control.click();await page.waitForFunction(async()=>/Azure klíč/.test((await ask('DABING_STATUS')).error));
  assert.equal(await page.evaluate(()=>builtinCalls),0,'missing cloud credentials never fall back to built-in speech');
  await page.evaluate(()=>{cloudError=true;changeSettings({azureKey:'fake-azure'});});
  await control.click();await page.waitForFunction(async()=>(await ask('DABING_STATUS')).active);
  await page.locator('.ytp-caption-segment').evaluate(el=>{el.textContent='Toto je test. Další věta.';});
  await page.waitForFunction(async()=>/Cloud test failure/.test((await ask('DABING_STATUS')).error));
  assert.equal(await page.evaluate(()=>builtinCalls),0,'cloud API error does not play fallback speech');
  await page.evaluate(()=>{failStart=true;changeSettings({ttsEngine:'gemini'});});await control.click();
  await page.waitForFunction(async()=>/Gemini test failure/.test((await ask('DABING_STATUS')).error));
  assert.equal((await page.evaluate(()=>ask('DABING_STATUS'))).active,false);
  await page.evaluate(()=>{failStart=false;startGate=new Promise(resolve=>window.releaseStart=resolve);});
  await control.click();await page.waitForFunction(async()=>(await ask('DABING_STATUS')).changingMode);
  assert.equal(await action.innerText(),'DAB');assert.match(await action.getAttribute('title'),/Přepínám/);
  assert.equal(await control.innerText(),'DAB');assert.match(await control.getAttribute('title'),/Přepínám/);
  await page.evaluate(()=>{changeSettings({ttsEngine:'azure'});changeSettings({ttsEngine:'builtin'});releaseStart();startGate=null;});
  await page.waitForFunction(async()=>{const s=await ask('DABING_STATUS');return s.active&&s.engine==='builtin'&&!s.changingMode;});
  assert.equal(await control.innerText(),'DAB');assert.match(await control.getAttribute('title'),/Hlas prohlížeče/);
  await control.click();await page.waitForFunction(async()=>!(await ask('DABING_STATUS')).active);
  await page.evaluate(()=>{
    document.querySelector('.ytp-caption-segment').textContent='';cloudError=false;
    Object.defineProperty(document.querySelector('video'),'duration',{value:120,configurable:true});
    startGate=new Promise(resolve=>window.releaseStart=resolve);
    window.fullRequest=ask('DABING_FULL_START');
  });
  await page.waitForFunction(async()=>(await ask('DABING_FULL_STATUS')).phase==='starting');
  await page.evaluate(()=>{changeSettings({ttsEngine:'azure'});releaseStart();startGate=null;});
  await page.waitForFunction(async()=>{const s=await ask('DABING_STATUS');return s.active&&s.engine==='azure'&&!s.changingMode;});
  assert.equal((await page.evaluate(()=>ask('DABING_FULL_STATUS'))).running,false);
  const tail=await page.evaluate(()=>messages.slice(messages.map(m=>m.type).lastIndexOf('GEMINI_START')).map(m=>m.type));
  assert(tail.filter(t=>t==='GEMINI_STOP').length>=1,'pending full start is stopped before switching provider');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:'ui-0.22.7-player-mode.png'});
  console.log('PASS: compact DAB action button, selected engine in tooltip, player button labels, Gemini default/selection, live mode/language switching, credential/API failures without fallback, latest selection wins during pending startup.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
