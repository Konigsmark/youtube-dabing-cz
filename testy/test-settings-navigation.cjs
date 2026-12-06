const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const origin='chrome-extension://test-extension/';
function fixture(){
  let next=20,creations=0,failCreate=false,listener;
  const tabs=new Map([[1,{id:1,windowId:7,url:'https://www.youtube.com/watch?v=test',active:true}]]);
  const windows=new Map([[7,{id:7,state:'maximized',focused:true}],[8,{id:8,state:'minimized',focused:false}]]);
  const focusCalls=[];
  const chrome={
    runtime:{id:'test-extension',getURL:path=>origin+path,onMessage:{addListener:fn=>{listener=fn}},getContexts:async filter=>[...tabs.values()].filter(t=>t.url.startsWith(origin)&&(!filter.tabIds||filter.tabIds.includes(t.id))).map(t=>({contextType:'TAB',documentUrl:t.url,tabId:t.id}))},
    tabs:{get:async id=>{if(!tabs.has(id))throw Error('No tab');const tab={...tabs.get(id)};if(tab.url.startsWith(origin))delete tab.url;return tab;},
      create:async props=>{if(failCreate)throw Error('Create failed');creations++;const t={id:next++,windowId:7,...props};tabs.set(t.id,t);return {...t};},
      update:async(id,props)=>{if(!tabs.has(id))throw Error('No tab');const t=tabs.get(id);Object.assign(t,props);if(props.active)for(const other of tabs.values())if(other.windowId===t.windowId&&other.id!==id)other.active=false;return {...t};}},
    windows:{get:async id=>({...windows.get(id)}),update:async(id,props)=>{focusCalls.push({id,...props});if(props.focused)for(const w of windows.values())w.focused=false;Object.assign(windows.get(id),props);return {...windows.get(id)};}}
  };
  const context=vm.createContext({chrome,URL,Number,Error});
  vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/settings-navigation.js','utf8')+'\nglobalThis.nav=SettingsNavigation;',context);
  return {nav:context.nav,tabs,windows,focusCalls,get creations(){return creations},fail(value){failCreate=value},listener:(...args)=>listener(...args)};
}
(async()=>{
  const f=fixture();
  const [a,b]=await Promise.all([f.nav.open(1),f.nav.open(1)]);
  assert.equal(a.tabId,b.tabId);assert.equal(f.creations,1,'rapid clicks create one tab');
  const tab=f.tabs.get(a.tabId);assert.equal(tab.active,true);assert.equal(tab.url,origin+'src/settings.html?returnTabId=1');
  assert.equal(f.windows.get(7).state,'maximized','opening preserves maximized window');
  await f.nav.back(1);assert.equal(f.tabs.get(1).active,true);
  tab.windowId=8;tab.active=false;
  await f.nav.open(1);assert.equal(f.creations,1,'reuse existing settings in another window');
  assert.equal(tab.active,true);assert.equal(f.windows.get(8).focused,true);assert.equal(f.windows.get(8).state,'normal','restore minimized options window');
  await f.nav.back(1);assert.equal(f.windows.get(7).focused,true);assert.equal(f.windows.get(7).state,'maximized');
  f.tabs.set(2,{id:2,windowId:7,url:'https://www.youtube.com/watch?v=other'});
  await f.nav.open(2);assert.equal(tab.url,origin+'src/settings.html?returnTabId=2','remember latest video');
  f.tabs.delete(2);await assert.rejects(f.nav.back(2),/Původní karta/);
  f.tabs.set(3,{id:3,windowId:7,url:'https://example.com/'});await assert.rejects(f.nav.back(3),/Původní karta/);
  assert.equal(f.listener({type:'OPEN_SETTINGS'},{id:'test-extension',url:'https://www.youtube.com/watch?v=test'},()=>{throw Error('untrusted message accepted')}),undefined);
  const result=await new Promise(resolve=>f.listener({type:'OPEN_SETTINGS',returnTabId:1},{id:'test-extension',url:origin+'src/popup.html'},resolve));assert.equal(result.ok,true);
  const g=fixture();g.fail(true);await assert.rejects(g.nav.open(1),/Create failed/);g.fail(false);await g.nav.open(1);assert.equal(g.creations,1,'retry after failure');
  const h=fixture();await h.nav.open(null);assert.equal([...h.tabs.values()].at(-1).url,origin+'src/settings.html','opening without video');
  console.log('PASS: active options tab, reuse, concurrent clicks, window focus/restore, source return, closed source, sender validation and retry.');
})().catch(e=>{console.error(e);process.exit(1)});
