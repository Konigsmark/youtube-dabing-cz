const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path=require('path'),assert=require('assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1200,height:1000},deviceScaleFactor:1});
    const values={geminiKey:'mock-key',targetLang:'cs'},writes=[],messages=[],exceptions=[];let failSave=false;
    context.on('page',p=>p.on('pageerror',e=>exceptions.push(e.message)));
    await context.exposeBinding('readSettings',async(_,defaults)=>({...defaults,...values}));
    await context.exposeBinding('writeSettings',async(_,delta)=>{
      if(failSave)throw Error('Test storage unavailable');
      writes.push(delta);const changes={};for(const[key,newValue]of Object.entries(delta))changes[key]={oldValue:values[key],newValue};Object.assign(values,delta);
      await Promise.all(context.pages().map(p=>p.evaluate(changes=>{for(const fn of window.storageListeners||[])fn(changes,'sync');},changes)));
    });
    await context.exposeBinding('sendRuntime',async(_,m)=>{messages.push(m);return m.type==='FOCUS_SOURCE_TAB'?{error:'Původní karta YouTube už není dostupná.'}:{ok:true};});
    await context.addInitScript(()=>{
      window.storageListeners=[];
      window.chrome={storage:{sync:{get:readSettings,set:writeSettings},onChanged:{addListener:fn=>storageListeners.push(fn),removeListener:fn=>{storageListeners=storageListeners.filter(f=>f!==fn)}}},runtime:{getManifest:()=>({version:'0.22.0'}),sendMessage:sendRuntime},tabs:{query:async()=>[],sendMessage:async()=>({})}};
    });
    const file='file:///'+path.resolve('youtube-dabing-cz-0.16.0/src/settings.html').replaceAll('\\','/');
    const page=await context.newPage();await page.goto(file+'?returnTabId=1');
    await page.waitForFunction(()=>document.getElementById('geminiKey').value==='mock-key');
    assert.equal(writes.length,0,'opening settings never rewrites stored preferences');
    assert.equal(messages.length,0,'opening settings does not initiate capture, media, or polling');
    assert(await page.locator('#geminiKey').isVisible());assert(await page.locator('#ttsSettings').isHidden());
    await page.screenshot({path:'ui-0.22.0-settings.png',fullPage:true});
    await page.locator('#engine').selectOption('azure');await page.waitForFunction(()=>!document.getElementById('azureBox').hidden);
    assert.deepEqual(writes.at(-1),{ttsEngine:'azure',recordDubbing:false});
    await page.locator('#azureRegion').fill(' WestEurope ');await page.locator('#azureRegion').press('Tab');
    await page.waitForFunction(()=>Preferences.values.azureRegion==='westeurope');
    await page.locator('#engine').selectOption('gemini');await page.waitForFunction(()=>document.getElementById('ttsSettings').hidden);
    await page.locator('#gsubs').uncheck();await page.waitForFunction(()=>Preferences.values.geminiSubs===false);
    const popup=await context.newPage();await popup.goto(file.replace('settings.html','popup.html'));
    await popup.waitForFunction(()=>document.getElementById('lang').value==='cs');
    await popup.locator('#lang').selectOption('sk');await page.waitForFunction(()=>document.getElementById('lang').value==='sk');
    await page.locator('#geminiKey').fill('new-mock-key');await page.locator('#geminiKey').press('Tab');await page.waitForFunction(()=>Preferences.values.geminiKey==='new-mock-key');
    assert.equal(values.targetLang,'sk','settings does not overwrite a language changed in the popup');
    await popup.waitForFunction(()=>Preferences.values.geminiKey==='new-mock-key');
    await popup.locator('#recordDubbing').check();await page.waitForFunction(()=>document.getElementById('recordDubbing').checked);
    assert.equal(values.ttsEngine,'gemini');
    await page.locator('#recordDubbing').uncheck();await popup.waitForFunction(()=>!document.getElementById('recordDubbing').checked);
    await page.setViewportSize({width:360,height:740});await page.screenshot({path:'ui-0.22.0-settings-narrow.png',fullPage:true});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal overflow at 360px');
    assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);return ids.length===new Set(ids).size}),true);
    await page.locator('#back').click();assert(await page.locator('#settingsStatus').isVisible());assert(messages.some(m=>m.type==='FOCUS_SOURCE_TAB'&&m.returnTabId===1));
    failSave=true;await page.locator('#lang').selectOption('en');await page.waitForFunction(()=>document.getElementById('settingsStatus').textContent.includes('nepodařilo uložit'));
    assert.equal(values.targetLang,'sk');failSave=false;
    await page.locator('#lang').selectOption('de');await page.waitForFunction(()=>Preferences.values.targetLang==='de');assert(await page.locator('#settingsStatus').isHidden());
    const before=messages.length;await page.goto(file);await page.waitForFunction(()=>document.getElementById('geminiKey').value==='new-mock-key');
    assert(await page.locator('#back').isHidden(),'native options page works without source tab');assert.equal(messages.length,before);
    assert.deepEqual(exceptions,[]);
    console.log('PASS: full settings page, responsive layout, engines, delta saves, two-page sync, source return errors, storage failure recovery, no capture initiated or JS errors.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
