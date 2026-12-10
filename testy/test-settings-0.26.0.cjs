/* 0.26.0: lišta „Uložit“ a „Zpět na video / Zavřít nastavení“ v nastavení.
 * Část 1: napodobené chrome.* (rychlé stavy a snímky). Část 2: skutečné rozšíření z rozbaleného balíčku.
 * Použití: node test-settings-0.26.0.cjs <složka s rozbaleným balíčkem> <složka pro dočasný profil>. Bez sítě, bez klíče. */
const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const src=name=>'file:///'+path.resolve(__dirname,'..','src',name).replaceAll('\\','/');
const shot=name=>path.resolve(__dirname,'ui-0.26.0-'+name+'.png');
const mock=()=>{
  window.calls=[];window.store={};window.failSave=false;
  window.chrome={runtime:{getManifest:()=>({version:'0.26.0'}),sendMessage:async m=>{window.calls.push(m);return m.type==='FOCUS_SOURCE_TAB'&&window.videoGone?{error:'Původní karta YouTube už není dostupná. Vyberte kartu s videem v horní liště Chromu.'}:{ok:true};}},
    storage:{onChanged:{addListener(){},removeListener(){}},sync:{get:async d=>({...d,...window.store}),set:async s=>{if(window.failSave)throw Error('úložiště je plné');Object.assign(window.store,s);}}},
    tabs:{getCurrent:async()=>({id:7}),remove:async id=>{window.calls.push({type:'TAB_REMOVE',id});}}};
};
(async()=>{
const exceptions=[];
const browser=await chromium.launch({channel:'msedge',headless:true});
async function open(query,viewport){
  const page=await browser.newPage({viewport,deviceScaleFactor:2});page.on('pageerror',e=>exceptions.push(e.message));
  await page.addInitScript(mock);await page.goto(src('settings.html')+query);
  await page.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.26.0');return page;
}
// --- otevřeno z karty s videem ---
let page=await open('?returnTabId=1',{width:900,height:800});
assert.equal(await page.locator('#leaveLabel').textContent(),'Zpět na video');
assert.equal(await page.locator('#saveState').textContent(),'Změny se ukládají samy.');
assert.equal(await page.locator('#back').isVisible(),true);
// lišta je vidět bez posouvání a drží se dole
const box=await page.locator('.settings-actions').boundingBox();
assert.ok(box&&box.y+box.height<=800&&box.y>600,'lišta je u spodního okraje okna: '+JSON.stringify(box));
// rozepsaný klíč bez opuštění pole: „Uložit“ ho zapíše
await page.locator('#geminiKey').pressSequentially('  zkusebni-klic  ');
assert.equal(await page.evaluate(()=>window.store.geminiKey),undefined,'před stiskem Uložit pole ještě uložené není');
await page.locator('#saveAll').click();
await page.waitForFunction(()=>window.store.geminiKey==='zkusebni-klic');
await page.waitForFunction(()=>/^Uloženo ✓ \d{1,2}:\d{2}$/.test(document.getElementById('saveState').textContent));
await page.screenshot({path:shot('settings')});
// „Zpět na video“ uloží rozepsané pole a přepne na kartu s videem
await page.locator('#azureRegion').evaluate(el=>{el.closest('[hidden]')?.removeAttribute('hidden');});
await page.locator('#azureRegion').pressSequentially('WestEurope');
await page.evaluate(()=>{document.querySelector('.settings-actions').scrollIntoView();});
await page.locator('#leave').click();
await page.waitForFunction(()=>window.calls.some(m=>m.type==='FOCUS_SOURCE_TAB'&&m.returnTabId===1));
assert.equal(await page.evaluate(()=>window.store.azureRegion),'westeurope');
// karta s videem už není: tlačítko to řekne česky
await page.evaluate(()=>{window.videoGone=true;});
await page.locator('#leave').click();
await page.waitForFunction(()=>document.getElementById('settingsStatus').classList.contains('error'));
assert.match(await page.locator('#settingsStatus').textContent(),/Původní karta YouTube už není dostupná/);
// uložení selže: nikam se neodchází a je to vidět
await page.evaluate(()=>{window.failSave=true;window.calls.length=0;});
await page.locator('#geminiKey').fill('jiny-klic');
await page.locator('#saveAll').click();
await page.waitForFunction(()=>document.getElementById('saveState').classList.contains('error'));
assert.match(await page.locator('#saveState').textContent(),/^Nepodařilo se uložit: /);
await page.locator('#leave').click();
await page.waitForFunction(()=>!document.getElementById('leave').disabled);
assert.equal(await page.evaluate(()=>window.calls.filter(m=>m.type==='FOCUS_SOURCE_TAB').length),0,'při chybě uložení se karta nepřepíná');
await page.close();
// --- otevřeno jinak (bez karty s videem) ---
page=await open('',{width:900,height:800});
assert.equal(await page.locator('#leaveLabel').textContent(),'Zavřít nastavení');
assert.equal(await page.locator('#back').isVisible(),false);
await page.locator('#geminiKey').pressSequentially('klic-2');
await page.locator('#leave').click();
await page.waitForFunction(()=>window.calls.some(m=>m.type==='TAB_REMOVE'&&m.id===7));
assert.equal(await page.evaluate(()=>window.store.geminiKey),'klic-2');
assert.equal(await page.evaluate(()=>window.calls.some(m=>m.type==='FOCUS_SOURCE_TAB')),false);
await page.close();
// --- úzké okno ---
page=await open('?returnTabId=1',{width:400,height:800});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'bez vodorovného přetečení');
await page.screenshot({path:shot('settings-narrow')});
await page.close();await browser.close();
assert.deepEqual(exceptions,[]);

// --- skutečné rozšíření ---
const extension=path.resolve(process.argv[2]),profile=fs.mkdtempSync(path.join(path.resolve(process.argv[3]),'profil-'));
const context=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,viewport:{width:1000,height:900},ignoreDefaultArgs:['--disable-extensions'],
  args:['--disable-extensions-except='+extension,'--load-extension='+extension]});
try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:15000});
  const base=worker.url().replace('src/background.js','');
  assert.equal(await worker.evaluate(()=>chrome.runtime.getManifest().version),'0.26.0');
  const settings=await context.newPage();const errors=[];settings.on('pageerror',e=>errors.push(e.message));
  await settings.goto(base+'src/settings.html');
  await settings.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.26.0');
  assert.equal(await settings.locator('#leaveLabel').textContent(),'Zavřít nastavení');
  await settings.locator('#geminiKey').pressSequentially('zkusebni-klic-rozsireni');
  await settings.locator('#saveAll').click();
  await settings.waitForFunction(()=>/^Uloženo ✓/.test(document.getElementById('saveState').textContent));
  assert.equal((await worker.evaluate(()=>chrome.storage.sync.get('geminiKey'))).geminiKey,'zkusebni-klic-rozsireni','klíč je ve skutečném úložišti');
  // skrytí karty uloží rozepsané pole samo. Edge bez hlavičky drží každou kartu jako viditelnou, proto je
  // událost skrytí vyvolaná uměle; zápis do úložiště je skutečný.
  await settings.locator('#geminiKey').fill('zkusebni-klic-3');
  await settings.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  for(let i=0;i<40&&(await worker.evaluate(()=>chrome.storage.sync.get('geminiKey'))).geminiKey!=='zkusebni-klic-3';i++)await new Promise(r=>setTimeout(r,100));
  assert.equal((await worker.evaluate(()=>chrome.storage.sync.get('geminiKey'))).geminiKey,'zkusebni-klic-3','skrytí karty uloží rozepsané pole');
  await settings.evaluate(()=>{delete document.hidden;});
  // „Zavřít nastavení“ kartu opravdu zavře
  const closed=settings.waitForEvent('close',{timeout:10000});
  await settings.locator('#leave').click();await closed;
  assert.deepEqual(errors,[]);
}finally{await context.close();}
console.log('PASS: Uložit zapíše i rozepsané pole, Zpět na video uloží a přepne, Zavřít nastavení uloží a zavře kartu, chyby jsou vidět česky; ověřeno i ve skutečném rozšíření 0.26.0');
process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
