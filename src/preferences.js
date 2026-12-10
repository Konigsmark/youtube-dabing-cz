/* Settings shared between the popup and the persistent options tab. */
const Preferences = (() => {
const DEFAULTS = {
  recordDubbing:false, enabled:false, targetLang:'cs', rate:1.1, pitch:1, volume:1, voiceURI:'',
  muteOriginal:true, duckVolume:.2, ttsEngine:'gemini',
  elevenKey:'', elevenVoiceId:'21m00Tcm4TlvDq8ikWAM', elevenModel:'eleven_multilingual_v2',
  azureKey:'', azureRegion:'', azureVoice:'cs-CZ-VlastaNeural', geminiKey:'', geminiSubs:true,
  geminiModel:'g4', geminiVoice:'auto', geminiGain:0, geminiOriginal:0, geminiRecordOriginal:false, geminiVoiceCut:false,
  subSize:'m', subPosition:'bottom', subBackground:'semi', subColor:'yellow'
};
const bindings={targetLang:'lang',voiceURI:'voice',rate:'rate',pitch:'pitch',volume:'volume',muteOriginal:'mute',duckVolume:'duck',enabled:'enabled',ttsEngine:'engine',elevenKey:'elevenKey',elevenVoiceId:'elevenVoice',elevenModel:'elevenModel',azureKey:'azureKey',azureRegion:'azureRegion',azureVoice:'azureVoice',geminiKey:'geminiKey',geminiSubs:'gsubs',recordDubbing:'recordDubbing',geminiModel:'gmodel',geminiVoice:'gvoice',geminiGain:'ggain',geminiOriginal:'gorig',geminiRecordOriginal:'grecorig',geminiVoiceCut:'gvcut',subSize:'subsize',subPosition:'subpos',subBackground:'subbg',subColor:'subcolor'};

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
      if(key==='ttsEngine' && value!=='gemini')delta.recordDubbing=false;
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
  // Text fields are written on "change", which fires only when the field loses focus. This writes whatever
  // is typed right now, so a key pasted just before leaving the page is not lost.
  async function flush() {
    if(!ready)return;
    for(const [key,id] of Object.entries(bindings)){
      const el=element(id);if(!el||!['text','password'].includes(el.type))continue;
      let value=el.value.trim();if(key==='azureRegion')value=value.toLowerCase();
      if(value!==values[key])await save(id);
    }
    return pending;
  }
  return {
    get values(){return values;},save,flush,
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
})();
