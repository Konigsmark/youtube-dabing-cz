/* Popup UI. All settings and capture actions stay in the extension APIs. */
const $=id=>document.getElementById(id);
const names={gemini:'Gemini Live Translate 3.5',azure:'Azure',elevenlabs:'ElevenLabs',builtin:'Hlas prohlížeče',auto:'Automatický režim'};
let isActive=false, fullRunning=false, validTab=false, actionBusy=false, refreshing=false, modeChanging=false;
let tabId=null, settingsReady=false, pollTimer;
const errors={live:'',full:'',record:''};
function message(id,text,error=false){const el=$(id);el.textContent=text||'';el.hidden=!text;el.classList.toggle('error',!!error);}
function connection(text,state='idle'){
  $('connectionStatus').replaceChildren();const dot=document.createElement('i');dot.className='status-dot';$('connectionStatus').append(dot,document.createTextNode(text));document.body.dataset.session=state;
}
function setBtn(){
  $('toggleLabel').textContent=isActive?'Zastavit':'Spustit';$('toggle').classList.toggle('on',isActive);
  $('toggle').disabled=!validTab||actionBusy||fullRunning;
  $('fullVideoLabel').textContent=fullRunning?'Zastavit celý dabing':'Dabing celého videa';$('fullVideo').classList.toggle('on',fullRunning);
  $('fullVideo').disabled=!validTab||actionBusy||modeChanging||(isActive&&!fullRunning);
  $('recordDubbing').disabled=isActive||fullRunning||actionBusy;
}
async function sendTab(type){if(!tabId)throw Error('Otevřete video na YouTube.');return chrome.tabs.sendMessage(tabId,{type});}
async function recordingRequest(action,format){const r=await chrome.runtime.sendMessage({type:'RECORD_REQUEST',action,format});if(r?.error)throw Error(r.error);return r||{};}
function renderRecording(s){
  const busy=s.recording||s.finishing||s.subtitlesActive;
  $('downloadSrt').disabled=!s.srt||busy||actionBusy;$('downloadMd').disabled=!s.md||busy||actionBusy;
  $('downloadMp4').disabled=!s.mp4||busy||actionBusy;$('downloadMp3').disabled=!s.mp3||busy||actionBusy;
  $('recordFinish').hidden=!s.recording||fullRunning;$('recordFinish').disabled=!s.recording||s.finishing||fullRunning||actionBusy;
  $('recordBadge').textContent=s.recording?'Nahrává se':s.subtitlesActive?'Sbírám titulky':s.finishing?'Ukládá se':s.mp4||s.mp3||s.srt||s.md?'Připraveno':'Zatím prázdná';
  $('recordBadge').className='pill'+(s.recording?' recording':s.mp4||s.mp3||s.srt||s.md?' ready':'');
  const text=errors.record||s.error||(s.recording?'Záznam běží. Nabídku můžete zavřít, kartu nechte otevřenou.':s.finishing?'Dokončuji soubory. Ještě chvíli…':s.subtitlesActive?'Překládané titulky se ukládají. SRT a MD stáhnete po zastavení dabingu.':s.mp4||s.mp3||s.srt||s.md?s.srtSeparate?'SRT a MD jsou z posledního dabingu; MP4 a MP3 z poslední nahrávky.':'Vyberte formát a uložte si soubor do počítače.':'Po dokončení dabingu zde najdete dostupné soubory.');
  $('exportName').textContent=s.name||'';$('exportName').hidden=!s.name;$('exportName').title=s.name||'';
  $('recordStatus').textContent=s.recording?'Průběžně ukládám na disk · '+(s.bytes/1048576).toFixed(1)+' MB':text;$('recordStatus').title=s.name||'';
}
async function refresh(){
  if(refreshing||!settingsReady)return;refreshing=true;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});tabId=tab?.id||null;
    const youtube=!!tab&&/^https:\/\/www\.youtube\.com\/(watch|shorts\/|embed\/)/.test(tab.url||'');
    const [normal,full,record]=await Promise.allSettled([youtube?sendTab('DABING_STATUS'):Promise.resolve(null),youtube?sendTab('DABING_FULL_STATUS'):Promise.resolve(null),recordingRequest('RECORD_STATUS')]);
    const n=normal.status==='fulfilled'?normal.value:null;const f=full.status==='fulfilled'?full.value:null;
    $('sourceTitle').textContent=n?.videoTitle || (youtube?'Načítám název videa…':'Otevřete video na YouTube');
    $('sourceTitle').title=n?.videoTitle||'';
    $('sourceDuration').textContent=n?.duration>0&&Number.isFinite(n.duration)?Math.floor(n.duration/60)+':'+String(Math.floor(n.duration)%60).padStart(2,'0'):'';
    validTab=!!n;modeChanging=!!n?.changingMode;isActive=!!n?.active;fullRunning=!!f?.running;setBtn();
    let text=!youtube?'Otevřete video na YouTube':!validTab?'Obnovte kartu YouTube':modeChanging?'Přepínám režim dabingu':fullRunning?f.phase==='starting'?'Připravuji Gemini':f.phase==='finishing'?'Dokončuji nahrávku':f.phase==='reconnecting'?'Obnovuji spojení · video pozastavené':'Gemini Live Translate 3.5 · celý dabing':isActive?n.geminiState==='connecting'?'Připojuji Gemini':(names[n.engine]||'Dabing')+' · běží':Preferences.values.geminiKey.trim()?'Připraveno k překladu':'Vložte Gemini klíč v nastavení';
    connection(text,n?.error?'error':isActive&&n?.geminiState!=='connecting'?'running':fullRunning?'connecting':'idle');
    message('status',errors.live||n?.error||(!youtube?'Otevřete video na youtube.com.':!validTab?'Obnovte stránku videa (F5).':''),!!(errors.live||n?.error));
    message('fullStatus',errors.full||f?.text,!!errors.full);
    $('fullProgress').hidden=!fullRunning||f?.phase==='starting';
    if(f?.duration>0){const percent=Math.min(100,Math.max(0,(f.currentTime||0)/f.duration*100));$('progressBar').value=percent;$('progressText').textContent=Math.floor(percent)+' %';}
    if(record.status==='fulfilled')renderRecording(record.value);else $('recordStatus').textContent=errors.record||'Nahrávku se nepodařilo načíst. Otevřete nabídku znovu.';
  }catch(e){connection('Připojení není dostupné','error');}
  finally{refreshing=false;}
}
async function action(kind,fn){
  if(actionBusy)return;actionBusy=true;errors[kind]='';setBtn();
  try{await fn();}catch(e){errors[kind]=e.message||'Akci se nepodařilo dokončit.';message(kind==='full'?'fullStatus':'status',errors[kind],true);}
  finally{actionBusy=false;await refresh();setBtn();}
}
async function init(){
  await Preferences.init(()=>{},text=>{errors.live=text;message('status',text,!!text);});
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
  $('toggle').addEventListener('click',()=>action('live',async()=>{await Preferences.save();const r=await sendTab('DABING_TOGGLE');if(r?.error)throw Error(r.error);}));
  $('fullVideo').addEventListener('click',()=>action('full',async()=>{await Preferences.save();message('fullStatus',fullRunning?'Zastavuji a ukládám…':'Připravuji překladač. Video zatím zůstane pozastavené.');const r=await sendTab(fullRunning?'DABING_FULL_CANCEL':'DABING_FULL_START');if(r?.error)throw Error(r.error);}));
  for(const[id,act,format]of[['recordFinish','RECORD_FINISH'],['downloadMp4','RECORD_DOWNLOAD','mp4'],['downloadMp3','RECORD_DOWNLOAD','mp3'],['downloadSrt','RECORD_DOWNLOAD','srt'],['downloadMd','RECORD_DOWNLOAD','md']])$(id).addEventListener('click',()=>action('record',async()=>{await recordingRequest(act,format);}));
  await refresh();pollTimer=setInterval(refresh,1500);
}
init().catch(e=>{message('status','Nabídku nelze načíst: '+e.message,true);connection('Chyba načítání','error');});
window.addEventListener('pagehide',()=>{clearInterval(pollTimer);});
