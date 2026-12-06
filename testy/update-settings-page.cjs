const fs=require('fs');
const path='youtube-dabing-cz-0.16.0/';
let popup=fs.readFileSync(path+'src/popup.html','utf8');
const advanced=popup.match(/<main id="viewAdv" hidden>[\s\S]*?<\/main>/)[0];
const language=popup.match(/<div class="language-row">[\s\S]*?<\/select><\/div>/)[0];
const record=popup.match(/<label class="switch-row" for="recordDubbing">[\s\S]*?<\/label>/)[0];
const head=popup.slice(0,popup.indexOf('<main id="viewBasic">'));
const footer=popup.slice(popup.indexOf('<footer'));
const settings=head.replace('<body class="popup">','<body class="popup settings-page">')
  .replace('<title>YouTube Dabing CZ · Gemini Live Translate</title>','<link rel="stylesheet" href="settings.css"><title>Nastavení · Dabing CZ</title>')
  .replace(/<button id="more"[\s\S]*?<\/button>/,'<span class="pill accent-pill">NASTAVENÍ</span>')
  +advanced.replace('<main id="viewAdv" hidden>','<main id="viewAdv">')
  .replace('aria-label="Zpět na dabing"','aria-label="Zpět na video" title="Zpět na video"')
  .replace('<section class="settings-card">','<p id="settingsStatus" class="status" role="status" hidden></p><p class="settings-intro">Jazyk, titulky a hlas na jednom místě. Změny se ukládají automaticky.</p>'+language+'<section class="settings-card">')
  .replace('<h2>Režim při sledování</h2>','<h2>Režim při sledování</h2>'+record)
  +footer.replace('Kontroluji připojení','Změny se ukládají automaticky').replace('<script src="popup.js"></script>','<script src="preferences.js"></script><script src="settings.js"></script>');
fs.writeFileSync(path+'src/settings.html',settings.replaceAll('v0.21.0','v0.21.1'));
popup=popup.replace(advanced+'\r\n','').replace(advanced+'\n','').replace('<script src="popup.js"></script>','<script src="preferences.js"></script><script src="popup.js"></script>').replaceAll('v0.21.0','v0.21.1');
fs.writeFileSync(path+'src/popup.html',popup);
let js=fs.readFileSync(path+'src/popup.js','utf8');
const defaults=js.slice(js.indexOf('const DEFAULTS'),js.indexOf('const $'));
const bindings=js.match(/const bindings=.*?;\r?\n/)[0];
fs.writeFileSync(path+'src/preferences.js',`/* Settings shared between the popup and the persistent options tab. */\nconst Preferences = (() => {\n${defaults}${bindings}
  let values={},pending=Promise.resolve(),ready=false,changed=()=>{},report=()=>{},timer;
  const element=id=>document.getElementById(id);
  function render(key,value) {
    const el=element(bindings[key]);if(!el)return;
    if(el.tagName==='SELECT' && value && !Array.from(el.options).some(o=>o.value===value))el.add(new Option('Uložený hlas',value));
    if(el.type==='checkbox')el.checked=value;else el.value=value;
  }
  function saved(error) {
    const el=element('saved');if(!el)return;
    el.textContent=error?'Nelze uložit':'Uloženo ✓';el.classList.add('show');clearTimeout(timer);
    if(!error)timer=setTimeout(()=>el.classList.remove('show'),1800);
  }
  async function save(id) {
    if(!ready)return;
    if(!id)return pending;
    const key=Object.keys(bindings).find(key=>bindings[key]===id),el=element(id);
    if(!key||!el)return;
    let value=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value;
    if(['geminiKey','elevenKey','azureKey'].includes(key))value=value.trim();
    if(key==='azureRegion')value=value.trim().toLowerCase();
    // Each page writes only the edited field; it cannot overwrite another page's stale settings.
    pending=pending.catch(()=>{}).then(async()=>{
      const delta={[key]:value};
      if(key==='recordDubbing'&&value)delta.ttsEngine='gemini';
      if(key==='ttsEngine'){
        const current=await chrome.storage.sync.get({recordDubbing:false});
        if(current.recordDubbing)delta.ttsEngine='gemini';
      }
      await chrome.storage.sync.set(delta);Object.assign(values,delta);
      for(const [name,newValue] of Object.entries(delta))render(name,newValue);
      changed(values);saved();report('');
    }).catch(e=>{saved(e);report('Nastavení se nepodařilo uložit: '+e.message);throw e;});
    return pending;
  }
  function onStorage(changes,area) {
    if(area!=='sync')return;
    for(const [key,entry]of Object.entries(changes))if(key in bindings){
      values[key]=entry.newValue??DEFAULTS[key];
      const el=element(bindings[key]);
      if(el!==document.activeElement || !['text','password'].includes(el?.type))render(key,values[key]);
    }
    changed(values);
  }
  return {
    get values(){return values;},save,
    async init(onChange,onError) {
      changed=onChange;report=onError;
      values=await chrome.storage.sync.get(DEFAULTS);
      for(const key of Object.keys(bindings))render(key,values[key]);
      ready=true;changed(values);
      for(const id of Object.values(bindings)){
        const el=element(id);if(!el)continue;
        el.addEventListener(el.type==='range'?'input':'change',()=>{void save(id).catch(()=>{});});
      }
      chrome.storage.onChanged.addListener(onStorage);
      window.addEventListener('pagehide',()=>{clearTimeout(timer);chrome.storage.onChanged.removeListener(onStorage);},{once:true});
    }
  };
})();\n`);
js=js.replace(defaults,'').replace(bindings,'');
js=js.replace('let tabId=null, settingsReady=false, saveTimer, pollTimer;','let tabId=null, settingsReady=false, pollTimer;');
const helperStart=js.indexOf('function toggleBoxes()');
const helperEnd=js.indexOf('async function sendTab(');
js=js.slice(0,helperStart)+js.slice(helperEnd);
js=js.replace("$('geminiKey').value.trim()","Preferences.values.geminiKey.trim()");
const initStart=js.indexOf('  const s=await chrome.storage.sync.get(DEFAULTS);');
const initEnd=js.indexOf("  $('toggle').addEventListener",initStart);
js=js.slice(0,initStart)+`  await Preferences.init(()=>{},text=>{errors.live=text;message('status',text,!!text);});
  settingsReady=true;$('versionLabel').textContent='v'+chrome.runtime.getManifest().version;
  $('more').addEventListener('click',async()=>{
    $('more').disabled=true;
    try{
      await Preferences.save();
      const r=await chrome.runtime.sendMessage({type:'OPEN_SETTINGS',returnTabId:tabId});
      if(!r?.ok)throw Error(r?.error||'Nastavení se nepodařilo otevřít.');
    }catch(e){errors.live=e.message;message('status',e.message,true);}
    finally{$('more').disabled=false;}
  });
`+js.slice(initEnd);
js=js.replaceAll('await save()','await Preferences.save()');
const voicesStart=js.indexOf("  $('loadVoices').addEventListener");
const voicesEnd=js.indexOf('  await refresh();pollTimer=',voicesStart);
js=js.slice(0,voicesStart)+js.slice(voicesEnd);
js=js.replace('clearInterval(pollTimer);clearTimeout(saveTimer);','clearInterval(pollTimer);');
fs.writeFileSync(path+'src/popup.js',js);
const manifest=JSON.parse(fs.readFileSync(path+'manifest.json','utf8'));
manifest.version='0.21.1';manifest.options_ui={page:'src/settings.html',open_in_tab:true};
fs.writeFileSync(path+'manifest.json',JSON.stringify(manifest,null,2)+'\n');
let bg=fs.readFileSync(path+'src/background.js','utf8').replace("importScripts('video-title.js');","importScripts('video-title.js', 'settings-navigation.js');");
fs.writeFileSync(path+'src/background.js',bg);
console.log('Settings page separated; version 0.21.1.');
