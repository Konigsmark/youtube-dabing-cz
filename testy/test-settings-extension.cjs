const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
  const context=await chromium.launchPersistentContext(fs.mkdtempSync(path.resolve('qa-settings-profile-')),{
    channel:'msedge',headless:true,viewport:{width:1200,height:1000},ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+path.resolve('youtube-dabing-cz-0.16.0'),'--load-extension='+path.resolve('youtube-dabing-cz-0.16.0')]
  });
  try{
    const blank=await context.newPage();
    for(const page of context.pages())if(page!==blank)await page.close();
    // Only the YouTube document is a local fixture. Extension APIs and window/tab operations are real.
    await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Settings navigation test</title><h1>Test video tab</h1><video></video>'}));
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
    const base=worker.url().replace('src/background.js','');
    await worker.evaluate(()=>chrome.storage.sync.clear());
    const source=await context.newPage();await source.goto('https://www.youtube.com/watch?v=settings-qa');
    const sourceTab=await worker.evaluate(async()=>{const tabs=await chrome.tabs.query({});return tabs.find(t=>t.url?.includes('watch?v=settings-qa'));});
    assert(sourceTab?.id);
    const popup=await context.newPage();await popup.goto(base+'src/popup.html');
    const exceptions=[];popup.on('pageerror',e=>exceptions.push(e.message));
    await popup.waitForFunction(()=>settingsReady&&!refreshing);
    await worker.evaluate(async id=>{await chrome.tabs.update(id,{active:true});},sourceTab.id);
    await popup.evaluate(()=>refresh());
    assert.equal(await popup.evaluate(()=>tabId),sourceTab.id);
    const created=context.waitForEvent('page');
    await popup.evaluate(()=>document.getElementById('more').click());
    const settings=await created;settings.on('pageerror',e=>exceptions.push(e.message));
    await settings.waitForURL(base+'src/settings.html?returnTabId='+sourceTab.id);
    await settings.waitForFunction(()=>document.getElementById('versionLabel').textContent==='v0.22.0');
    assert(await settings.locator('#geminiKey').isVisible());
    const settingsId=await settings.evaluate(async()=> (await chrome.tabs.getCurrent()).id);
    const assertFocused=async id=>{
      const state=await worker.evaluate(async id=>{const tab=await chrome.tabs.get(id),win=await chrome.windows.get(tab.windowId);return {active:tab.active,focused:win.focused,state:win.state};},id);
      assert.equal(state.active,true);assert.equal(state.focused,true);return state;
    };
    await assertFocused(settingsId);
    await settings.screenshot({path:'ui-0.22.0-settings-extension.png',fullPage:true});
    await settings.locator('#lang').selectOption('de');
    await settings.waitForFunction(()=>Preferences.values.targetLang==='de');
    assert.equal(await worker.evaluate(async()=> (await chrome.storage.sync.get('targetLang')).targetLang),'de');
    await settings.locator('#back').click();await assertFocused(sourceTab.id);
    await popup.evaluate(()=>refresh());
    const reopened=await popup.evaluate(()=>chrome.runtime.sendMessage({type:'OPEN_SETTINGS',returnTabId:tabId}));
    assert.equal(reopened.tabId,settingsId,'real extension reuses settings tab');await assertFocused(settingsId);
    const minimized=await worker.evaluate(async id=>{const tab=await chrome.tabs.get(id);const window=await chrome.windows.create({tabId:id,state:'minimized'});return window.id;},settingsId);
    const restored=await popup.evaluate(id=>chrome.runtime.sendMessage({type:'OPEN_SETTINGS',returnTabId:id}),sourceTab.id);
    assert.equal(restored.tabId,settingsId);assert.equal((await assertFocused(settingsId)).state,'normal');
    assert.equal((await worker.evaluate(async()=>chrome.runtime.getContexts({contextTypes:['TAB']}))).filter(c=>c.documentUrl?.includes('/src/settings.html')).length,1);
    await settings.locator('#back').click();await assertFocused(sourceTab.id);
    await source.close();
    await settings.locator('#back').click();await settings.waitForFunction(()=>document.getElementById('settingsStatus').textContent.includes('Původní karta'));
    assert.deepEqual(exceptions,[]);
    console.log('PASS: loaded extension in isolated Edge; gear opens actual active settings tab; real storage; tab reuse; restore minimized other window; return to source; closed-source feedback.');
  }finally{await context.close();}
})().catch(e=>{console.error(e);process.exit(1)});
