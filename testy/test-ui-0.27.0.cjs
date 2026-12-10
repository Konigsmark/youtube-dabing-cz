/* 0.27.0: okno rozšíření a nastavení v Edge bez hlavičky, s napodobeným chrome.* API. Bez sítě a bez API klíče. */
const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path=require('path'),assert=require('assert/strict');
const src=name=>'file:///'+path.resolve(__dirname,'..','src',name).replaceAll('\\','/');
const shot=name=>path.resolve(__dirname,'ui-0.27.0-'+name+'.png');
const mock=()=>{
  window.mockState={normal:{active:false,engine:'gemini',geminiState:'idle',geminiModel:'',videoTitle:'Jak se učíme nové věci · přednáška',duration:240},full:{running:false,text:''},record:{recording:false,finishing:false,mp4:false,mp3:false,srt:false}};
  window.calls=[];window.store={geminiKey:'mock-test-key',...(window.presetStore||{})};
  const listeners=[];
  window.chrome={runtime:{getManifest:()=>({version:'0.27.0'}),sendMessage:async m=>{window.calls.push(m);if(m.type==='RECORD_REQUEST')return m.action==='RECORD_STATUS'?window.mockState.record:{ok:true};return {ok:true};}},
    storage:{onChanged:{addListener(f){listeners.push(f);},removeListener(){}},sync:{get:async d=>({...d,...window.store}),set:async s=>{Object.assign(window.store,s);}}},
    tabs:{query:async()=>[{id:1,url:'https://www.youtube.com/watch?v=test'}],sendMessage:async(id,m)=>{window.calls.push(m);
      if(m.type==='DABING_STATUS')return window.mockState.normal;if(m.type==='DABING_FULL_STATUS')return window.mockState.full;
      if(m.type==='DABING_TOGGLE'){const n=window.mockState.normal;n.active=!n.active;n.geminiState='ready';n.geminiModel=n.active?(window.mockRunModel||'g4'):'';return n;}return {};}}};
};
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true});
const exceptions=[];
async function open(file,viewport,preset){
  const page=await browser.newPage({viewport,deviceScaleFactor:2});
  page.on('pageerror',e=>exceptions.push(e.message));
  await page.addInitScript(p=>{window.presetStore=p;},preset||{});await page.addInitScript(mock);
  await page.goto(src(file));return page;
}
const pressed=page=>page.evaluate(()=>[...document.querySelectorAll('#voiceSegments button')].map(b=>(b.classList.contains('on')?'*':'')+b.textContent+(b.disabled?'(x)':'')).join(' '));

// --- okno rozšíření, výchozí nastavení: Gemini 4, napodobení ---
let page=await open('popup.html',{width:493,height:600});
await page.waitForFunction(()=>document.getElementById('connectionStatus').textContent==='Připraveno k překladu');
assert.equal(await page.locator('#brandCaption').textContent(),'GEMINI 4 LIVE TRANSLATE');
assert.equal(await pressed(page),'*Napodobit Mužský Ženský');
assert.equal(await page.locator('#voiceHint').textContent(),'Hlas se snaží napodobit mluvčího z videa.');
await page.screenshot({path:shot('home')});
// volba hlasu se uloží a je vidět
await page.getByRole('radio',{name:'Mužský'}).click();
await page.waitForFunction(()=>window.store.geminiVoice==='male');
assert.equal(await pressed(page),'Napodobit *Mužský Ženský');
assert.equal(await page.locator('#voiceHint').textContent(),'Pevný mužský hlas (Charon).');
await page.getByRole('radio',{name:'Ženský'}).click();
await page.waitForFunction(()=>window.store.geminiVoice==='female');
assert.equal(await pressed(page),'Napodobit Mužský *Ženský');
// za běhu jde hlas jen číst; popisek ukazuje skutečný model
await page.locator('#toggle').click();await page.waitForFunction(()=>document.getElementById('toggleLabel').textContent==='Zastavit');
assert.equal(await pressed(page),'Napodobit(x) Mužský(x) *Ženský(x)');
assert.match(await page.locator('#voiceHint').textContent(),/Změníte ho po zastavení dabingu\.$/);
assert.equal(await page.locator('#connectionStatus').textContent(),'Gemini 4 Live Translate · běží');
await page.screenshot({path:shot('running')});
// dabing spadl na zálohu 3.5: okno to přizná
await page.evaluate(()=>{mockState.normal.geminiModel='g35';});
await page.waitForFunction(()=>document.getElementById('connectionStatus').textContent==='Gemini Live Translate 3.5 · běží');
assert.equal(await page.locator('#brandCaption').textContent(),'GEMINI LIVE TRANSLATE 3.5');
await page.locator('#toggle').click();await page.waitForFunction(()=>document.getElementById('toggleLabel').textContent==='Spustit');
assert.equal(await page.locator('#brandCaption').textContent(),'GEMINI 4 LIVE TRANSLATE');
assert.equal(await pressed(page),'Napodobit Mužský *Ženský');
// chyba
await page.evaluate(()=>{mockState.normal.error='Gemini: Google odmítl klíč nebo účet (1008): API key not valid.';});
await page.waitForFunction(()=>document.getElementById('status').classList.contains('error'));
await page.screenshot({path:shot('error')});
// soubory ke stažení
await page.evaluate(()=>{mockState.normal.error='';mockState.record={mp4:true,mp3:true,srt:true,md:true,name:'Přeložený název videa [cs]',recording:false,finishing:false};});
await page.waitForFunction(()=>!document.getElementById('downloadMp4').disabled);
await page.locator('#downloadSrt').scrollIntoViewIfNeeded();await page.screenshot({path:shot('ready')});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'bez vodorovného přetečení');
assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return new Set(ids).size===ids.length;}),true,'jedinečná ID');
await page.close();

// --- okno rozšíření se zvoleným Gemini 3.5: pevný hlas nejde zvolit ---
page=await open('popup.html',{width:493,height:600},{geminiModel:'g35',geminiVoice:'male'});
await page.waitForFunction(()=>document.getElementById('connectionStatus').textContent==='Připraveno k překladu');
assert.equal(await page.locator('#brandCaption').textContent(),'GEMINI LIVE TRANSLATE 3.5');
assert.equal(await pressed(page),'*Napodobit Mužský(x) Ženský(x)');
assert.match(await page.locator('#voiceHint').textContent(),/Pevný hlas umí jen Gemini 4/);
await page.screenshot({path:shot('home-gemini-3.5')});
await page.close();

// --- nastavení ---
page=await open('settings.html',{width:900,height:1100});
await page.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.27.0');
assert.equal(await page.locator('#gmodel').inputValue(),'g4');assert.equal(await page.locator('#gvoice').inputValue(),'auto');
assert.equal(await page.locator('#gvoice').isDisabled(),false);
await page.locator('#gvoice').selectOption('male');await page.waitForFunction(()=>window.store.geminiVoice==='male');
await page.screenshot({path:shot('settings'),fullPage:true});
await page.locator('#gmodel').selectOption('g35');await page.waitForFunction(()=>window.store.geminiModel==='g35');
await page.waitForFunction(()=>document.getElementById('gvoice').disabled);
assert.match(await page.locator('#voiceNote').textContent(),/Pevný hlas umí jen Gemini 4/);
assert.equal(await page.locator('#brandCaption').textContent(),'GEMINI LIVE TRANSLATE 3.5');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'nastavení bez vodorovného přetečení');
await page.close();
// úzké okno nastavení
page=await open('settings.html',{width:400,height:900});
await page.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.27.0');
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'úzké nastavení bez vodorovného přetečení');
await page.screenshot({path:shot('settings-narrow'),fullPage:true});
await page.close();

assert.deepEqual(exceptions,[]);
await browser.close();
console.log('PASS: okno rozšíření (volba hlasu, uložení, stav za běhu, skutečný model, Gemini 3.5, chyba, soubory) a nastavení (model, hlas, úzké okno) bez chyb skriptu');
process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
