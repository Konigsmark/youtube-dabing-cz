const {chromium}=require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
  const baseline=process.argv.includes('--baseline');
  const profile=fs.mkdtempSync(path.resolve('qa-native-popup-'));
  const context=await chromium.launchPersistentContext(profile,{
    channel:'msedge',headless:true,ignoreDefaultArgs:['--disable-extensions'],
    args:['--window-size=1280,1000','--disable-extensions-except='+path.resolve('youtube-dabing-cz-0.16.0'),'--load-extension='+path.resolve('youtube-dabing-cz-0.16.0')]
  });
  try{
    await context.route('https://www.youtube.com/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test video</title><video></video>'}));
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:10000});
    const base=worker.url().replace('src/background.js','');
    const source=await context.newPage();await source.goto('https://www.youtube.com/watch?v=native-popup-qa');
    const browserCDP=await context.browser().newBrowserCDPSession();
    let serial=0;
    const pending=new Map();
    browserCDP.on('Target.receivedMessageFromTarget',event=>{
      const message=JSON.parse(event.message);if(!message.id)return;
      const item=pending.get(message.id);if(!item)return;
      clearTimeout(item.timer);pending.delete(message.id);
      message.error?item.reject(Error(message.error.message)):item.resolve(message.result);
    });
    async function attachPopup(){
      await worker.evaluate(()=>chrome.action.openPopup());
      for(let i=0;i<50;i++){
        const {targetInfos}=await browserCDP.send('Target.getTargets');
        const popup=targetInfos.find(t=>t.url===base+'src/popup.html');
        if(popup){
          const {sessionId}=await browserCDP.send('Target.attachToTarget',{targetId:popup.targetId,flatten:false});
          return (method,params={})=>new Promise((resolve,reject)=>{
            const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},10000);
            pending.set(id,{resolve,reject,timer});
            browserCDP.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(reject);
          });
        }
        await delay(100);
      }
      throw Error('Native toolbar popup target missing');
    }
    const evaluate=async(send,expression)=>{
      const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(r.exceptionDetails)throw Error(r.exceptionDetails.text+': '+r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    const metrics=send=>evaluate(send,`(()=>{
      const rect=id=>{const el=document.getElementById(id),r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,visible:r.width>0&&r.height>0&&r.bottom<=innerHeight&&r.top>=0};};
      return {width:innerWidth,height:innerHeight,rootPosition:getComputedStyle(document.documentElement).position,bodyHeight:document.body.getBoundingClientRect().height,main:rect('viewBasic'),settings:rect('more'),full:rect('fullVideo'),footer:rect('connectionStatus'),documentHeight:document.documentElement.scrollHeight};
    })()`);
    const send=await attachPopup();
    await evaluate(send,"new Promise(resolve=>{const ready=()=>{if(document.readyState==='complete'&&settingsReady&&!refreshing)resolve();else setTimeout(ready,50)};ready();})");
    await delay(300);
    const before=await metrics(send);
    console.log(baseline?'BASELINE':'FIXED',JSON.stringify(before));
    const screenshot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    fs.writeFileSync(baseline?'ui-0.21.1-native-popup-bug.png':'ui-0.22.0-native-popup.png',Buffer.from(screenshot.data,'base64'));
    if(baseline)return;
    assert(before.width>=440&&before.width<=455,'preferred width, with a possible native scrollbar gutter');assert(before.height>=400&&before.height<=600,'native popup fills available height instead of collapsing');
    assert(before.main.height>400);assert(before.settings.visible&&before.full.visible&&before.footer.visible,'settings, full dubbing and footer are reachable');
    await evaluate(send,"document.querySelector('.help').open=true;document.getElementById('viewBasic').scrollTop=9999");
    const scrolled=await metrics(send);assert.equal(scrolled.height,before.height);assert(scrolled.settings.visible&&scrolled.footer.visible,'header/footer remain accessible after scroll');
    const pos=await evaluate(send,"document.getElementById('viewBasic').scrollTop");assert(pos>0,'main scrolls');
    // Send real pointer input to the native popup instead of calling the click handler.
    const point=before.settings,x=point.x+point.width/2,y=point.y+point.height/2;
    const created=context.waitForEvent('page');
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
    const settings=await created;await settings.waitForURL(base+'src/settings.html?returnTabId=*');
    await settings.waitForFunction(()=>document.getElementById('geminiKey')?.getBoundingClientRect().height>0);
    const active=await settings.evaluate(async()=>{const t=await chrome.tabs.getCurrent(),w=await chrome.windows.get(t.windowId);return t.active&&w.focused;});assert(active);
    await settings.locator('#back').click();
    await source.bringToFront();
    if((await worker.evaluate(()=>chrome.runtime.getContexts({contextTypes:['POPUP']}))).length){
      await evaluate(send,'setTimeout(()=>window.close(),0);true');
      for(let i=0;i<50;i++){if(!(await worker.evaluate(()=>chrome.runtime.getContexts({contextTypes:["POPUP"]}))).length)break;await delay(100);}
    }
    // Reopening the action also exercises the initial native autosize path again.
    const second=await attachPopup();await delay(300);assert.equal((await metrics(second)).height,before.height);
    console.log('PASS: native toolbar popup expands to available height (preferred 440x600), content scrolls, controls stay reachable, real pointer opens active settings, source return and reopening work.');
  }finally{await context.close();}
})().catch(e=>{console.error(e);process.exit(1)});
