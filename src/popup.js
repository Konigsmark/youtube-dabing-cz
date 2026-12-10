/* Popup UI. All settings and capture actions stay in the extension APIs. */
const $=id=>document.getElementById(id);
const names={gemini:'Gemini Live Translate',azure:'Azure',elevenlabs:'ElevenLabs',builtin:'Hlas prohlížeče',auto:'Automatický režim'};
let isActive=false, fullRunning=false, validTab=false, actionBusy=false, refreshing=false, modeChanging=false;
let tabId=null, settingsReady=false, pollTimer;
const errors={live:'',full:'',record:''};
const modelNames={g4:'Gemini 4 Live Translate',g35:'Gemini Live Translate 3.5'};
const voiceHints={auto:'Hlas se snaží napodobit mluvčího z videa.',male:'Pevný mužský hlas (Charon).',female:'Pevný ženský hlas (Kore).'};
// Hrubý odhad ceny živého překladu vč. DPH, stejný pro oba modely a stejný jako v aplikaci pro Android.
const KC_PER_MINUTE=1, GAIN_STEP=3, GAIN_MIN=-24, GAIN_MAX=12, ORIG_STEP=5, ORIG_MAX=50;
function price(seconds){return seconds>0?' · asi '+Math.max(1,Math.round(seconds/60*KC_PER_MINUTE))+' Kč':'';}
function formatDb(db){return db===0?'0 dB':(db>0?'+':'−')+Math.abs(db)+' dB';}
let runningModel='';
// Běžící dabing hlásí model, který opravdu použil (po přepnutí na zálohu to může být 3.5); jinak platí nastavení.
function modelName(){return modelNames[(isActive||fullRunning)&&runningModel||Preferences.values.geminiModel]||modelNames.g4;}
function renderVoice(){
  const v=Preferences.values;if(!v||!('geminiVoice' in v))return;
  const old=v.geminiModel==='g35',running=isActive||fullRunning;
  const mode=old?'auto':GeminiVoices.mode(v.geminiVoice);
  for(const b of $('voiceSegments').children){
    const on=b.dataset.voice===mode;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on));
    b.disabled=running||actionBusy||(old&&!on);
  }
  const hint=mode==='custom'?'Vlastní hlas '+GeminiVoices.describe(v.geminiVoice)+'. Další hlasy najdete v nastavení.':voiceHints[mode];
  $('voiceHint').textContent=old?'Gemini 3.5 hlas vždy napodobuje. Pevný hlas umí jen Gemini 4, zvolíte ho v nastavení.':running?hint+' Změníte ho po zastavení dabingu.':hint;
  renderGain();renderOriginal();renderSubs();
  $('brandCaption').textContent=modelName().toUpperCase();
}
// Hlasitost dabingu Gemini: kroky po 3 dB, nad 0 dB zesílení s omezovačem. Platí hned, i během dabingu.
// Čte se ze skrytého pole: ukazuje uloženou hodnotu i stisk, který se ještě ukládá (rychlé klikání se tak nesčítá špatně).
function gainDb(){return Math.max(GAIN_MIN,Math.min(GAIN_MAX,Math.round(Number($('ggain').value)||0)));}
function renderGain(){
  const v=Preferences.values;if(!v||!('geminiGain' in v))return;
  const db=gainDb();$('gainRow').hidden=v.ttsEngine!=='gemini';
  $('gainValue').textContent=formatDb(db);$('gainValue').title=db>0?'Zesíleno nad původní hlasitost Gemini':db<0?'Ztišeno pod původní hlasitost Gemini':'Původní hlasitost Gemini';
  $('gainDown').disabled=db<=GAIN_MIN;$('gainUp').disabled=db>=GAIN_MAX;
}
// Původní zvuk pod dabingem: 0 % (jen dabing) až 50 %, kroky po 5 %. Platí hned, i během dabingu.
function origPct(){return Math.max(0,Math.min(ORIG_MAX,Math.round(Number($('gorig').value)||0)));}
function renderOriginal(){
  const v=Preferences.values;if(!v||!('geminiOriginal' in v))return;
  const pct=origPct();$('origRow').hidden=v.ttsEngine!=='gemini';
  // Utlumení řeči má smysl, jen když originál hraje.
  $('vcutRow').hidden=v.ttsEngine!=='gemini'||!pct;
  $('origValue').textContent=pct?pct+' %':'vypnuto';$('origValue').title=pct?'Původní zvuk videa hraje potichu pod dabingem':'Slyšíte jen dabing';
  $('origDown').disabled=pct<=0;$('origUp').disabled=pct>=ORIG_MAX;
}
function stepOriginal(delta){
  const pct=Math.max(0,Math.min(ORIG_MAX,origPct()+delta));if(pct===origPct())return;
  $('gorig').value=String(pct);renderOriginal();void Preferences.save('gorig').catch(()=>{});
}
// Přeložené titulky Gemini: zapnutí a velikost. Platí hned, i během dabingu.
function renderSubs(){
  const v=Preferences.values;if(!v||!('subSize' in v))return;
  $('subsBlock').hidden=v.ttsEngine!=='gemini';
  for(const b of $('subSegments').children){const on=b.dataset.size===v.subSize;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on));b.disabled=!v.geminiSubs;}
}
function stepGain(delta){
  const db=Math.max(GAIN_MIN,Math.min(GAIN_MAX,gainDb()+delta));if(db===gainDb())return;
  $('ggain').value=String(db);renderGain();void Preferences.save('ggain').catch(()=>{});
}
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
  renderVoice();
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
    validTab=!!n;modeChanging=!!n?.changingMode;isActive=!!n?.active;fullRunning=!!f?.running;runningModel=n?.geminiModel||'';setBtn();
    let text=!youtube?'Otevřete video na YouTube':!validTab?'Obnovte kartu YouTube':modeChanging?'Přepínám režim dabingu':fullRunning?f.phase==='starting'?'Připravuji Gemini':f.phase==='finishing'?'Dokončuji nahrávku':f.phase==='reconnecting'?'Obnovuji spojení · video pozastavené':modelName()+' · celý dabing'+price(n?.geminiSeconds):isActive?n.geminiState==='connecting'?'Připojuji Gemini':n.engine==='gemini'?modelName()+' · běží'+price(n.geminiSeconds):(names[n.engine]||'Dabing')+' · běží':Preferences.values.geminiKey.trim()?'Připraveno k překladu':'Vložte Gemini klíč v nastavení';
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
  await Preferences.init(renderVoice,text=>{errors.live=text;message('status',text,!!text);});
  $('gainDown').addEventListener('click',()=>stepGain(-GAIN_STEP));$('gainUp').addEventListener('click',()=>stepGain(GAIN_STEP));
  $('origDown').addEventListener('click',()=>stepOriginal(-ORIG_STEP));$('origUp').addEventListener('click',()=>stepOriginal(ORIG_STEP));
  for(const b of $('subSegments').children)b.addEventListener('click',()=>{$('subsize').value=b.dataset.size;void Preferences.save('subsize').catch(()=>{});});
  for(const b of $('voiceSegments').children)b.addEventListener('click',()=>{$('gvoice').value=b.dataset.voice;void Preferences.save('gvoice').catch(()=>{});});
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
