/* 0.23.0: vydaný balíček načtený jako skutečné rozšíření v Edge. Skutečné chrome.* API, žádná síť, žádný API klíč.
 * Použití: node test-extension-0.23.0.cjs <složka s rozbaleným balíčkem> <složka pro dočasný profil> */
const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const extension=path.resolve(process.argv[2]),profile=fs.mkdtempSync(path.join(path.resolve(process.argv[3]),'profil-'));
(async()=>{
  const context=await chromium.launchPersistentContext(profile,{
    channel:'msedge',headless:true,viewport:{width:1200,height:1000},ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+extension,'--load-extension='+extension]
  });
  const exceptions=[];
  try{
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:15000});
    const base=worker.url().replace('src/background.js','');
    assert.equal(await worker.evaluate(()=>chrome.runtime.getManifest().version),'0.23.0');
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.sync.get({geminiModel:'?',geminiVoice:'?'})),{geminiModel:'?',geminiVoice:'?'},'čistý profil nemá nic uloženo');

    const popup=await context.newPage();popup.on('pageerror',e=>exceptions.push('popup: '+e.message));
    await popup.setViewportSize({width:440,height:600});await popup.goto(base+'src/popup.html');
    await popup.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.23.0');
    await popup.waitForFunction(()=>document.querySelector('#voiceSegments button.on')?.dataset.voice==='auto');
    assert.equal(await popup.locator('#brandCaption').textContent(),'GEMINI 4 LIVE TRANSLATE');
    await popup.getByRole('radio',{name:'Mužský'}).click();
    await popup.waitForFunction(()=>document.querySelector('#voiceSegments button.on')?.dataset.voice==='male');
    assert.equal((await worker.evaluate(()=>chrome.storage.sync.get('geminiVoice'))).geminiVoice,'male','volba hlasu je ve skutečném úložišti');

    const settings=await context.newPage();settings.on('pageerror',e=>exceptions.push('nastavení: '+e.message));
    await settings.goto(base+'src/settings.html');
    await settings.waitForFunction(()=>document.getElementById('gvoice').value==='male');
    assert.equal(await settings.locator('#gmodel').inputValue(),'g4');
    await settings.locator('#gmodel').selectOption('g35');
    await settings.waitForFunction(()=>document.getElementById('gvoice').disabled);
    assert.equal((await worker.evaluate(()=>chrome.storage.sync.get('geminiModel'))).geminiModel,'g35');
    // Otevřené okno rozšíření se o změně dozví samo.
    await popup.waitForFunction(()=>document.getElementById('brandCaption').textContent==='GEMINI LIVE TRANSLATE 3.5');
    await popup.waitForFunction(()=>document.querySelector('#voiceSegments button.on')?.dataset.voice==='auto'&&document.querySelector('[data-voice="male"]').disabled);
    await settings.locator('#gmodel').selectOption('g4');
    await popup.waitForFunction(()=>document.querySelector('#voiceSegments button.on')?.dataset.voice==='male');

    // Pozadí předá model a hlas dál: stejné čtení, jaké dělá při spuštění dabingu.
    assert.deepEqual(await worker.evaluate(()=>chrome.storage.sync.get({recordDubbing:false,geminiModel:'g4',geminiVoice:'auto'})),{recordDubbing:false,geminiModel:'g4',geminiVoice:'male'});
    assert.deepEqual(exceptions,[]);
    console.log('PASS: balíček 0.23.0 se načte jako rozšíření, pozadí běží, volba hlasu a modelu se ukládá do skutečného úložiště a okna se navzájem aktualizují');
  }finally{await context.close();}
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
