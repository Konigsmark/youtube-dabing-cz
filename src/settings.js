const $=id=>document.getElementById(id);
function formatDb(db){return db===0?'0 dB':(db>0?'+':'−')+Math.abs(db)+' dB';}
// Dalších 28 hlasů Gemini 4 (Charon a Kore jsou výše jako Mužský a Ženský). Musí být v seznamu dřív, než se načte uložená volba.
function fillGeminiVoices(){
  for(const v of GeminiVoices.list())if(v.id!==GeminiVoices.MALE&&v.id!==GeminiVoices.FEMALE)$('gvoiceMore').append(new Option(v.label,v.id));
}
function status(text,error=false){$('settingsStatus').textContent=text;$('settingsStatus').hidden=!text;$('settingsStatus').classList.toggle('error',error);}
function render(){
  const e=$('engine').value;
  $('builtinBox').hidden=e!=='builtin';$('azureBox').hidden=!['azure','auto'].includes(e);$('elevenBox').hidden=e!=='elevenlabs';
  const old=$('gmodel').value==='g35';$('gvoice').disabled=old;
  $('voiceNote').textContent=old?'Gemini 3.5 hlas vždy napodobuje podle mluvčího. Pevný hlas umí jen Gemini 4.':'Pevný hlas platí pro celé video. Když ho Google odmítne, dabing pokračuje s napodobením mluvčího.';
  $('brandCaption').textContent=(old?'Gemini Live Translate 3.5':'Gemini 4 Live Translate').toUpperCase();
  $('ttsSettings').hidden=e==='gemini';$('pitchField').hidden=!['builtin','auto'].includes(e);
  for(const[range,output,f]of[['rate','rateVal',v=>v.toFixed(1)+'×'],['pitch','pitchVal',v=>v.toFixed(1)],['volume','volVal',v=>Math.round(v*100)+' %'],['duck','duckVal',v=>Math.round(v*100)+' %'],['ggain','ggainVal',formatDb],['gorig','gorigVal',v=>v?Math.round(v)+' %':'vypnuto']])$(output).textContent=f(Number($(range).value));
}
function fillVoices(){
  const selected=Preferences.values.voiceURI,voices=window.speechSynthesis?.getVoices()||[];
  $('voice').replaceChildren(new Option('Automaticky',''));
  for(const v of voices)$('voice').add(new Option(v.name+' ('+v.lang+')',v.voiceURI));
  if(selected&&!voices.some(v=>v.voiceURI===selected))$('voice').add(new Option('Uložený hlas',selected));
  $('voice').value=selected||'';
}
async function init(){
  fillGeminiVoices();
  await Preferences.init(render,text=>status(text,!!text));fillVoices();
  $('versionLabel').textContent='v'+chrome.runtime.getManifest().version;
  if(window.speechSynthesis)speechSynthesis.onvoiceschanged=fillVoices;
  const returnId=new URL(location.href).searchParams.get('returnTabId');
  const toVideo=returnId!==null;
  const saveState=(text,error=false)=>{$('saveState').textContent=text;$('saveState').classList.toggle('error',error);};
  const clock=()=>new Date().toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'});
  // Writes everything, including a field that is still being edited. Returns false when the write failed.
  async function saveAll(){
    try{await Preferences.flush();saveState('Uloženo ✓ '+clock());return true;}
    catch(e){saveState('Nepodařilo se uložit: '+e.message,true);return false;}
  }
  async function backToVideo(){
    const r=await chrome.runtime.sendMessage({type:'FOCUS_SOURCE_TAB',returnTabId:Number(returnId)});
    if(!r?.ok)throw Error(r?.error||'Kartu videa se nepodařilo aktivovat.');
    status('');
  }
  async function closeSettings(){
    const tab=await chrome.tabs.getCurrent();
    if(tab?.id!==undefined)await chrome.tabs.remove(tab.id);else window.close();
  }
  // The button says what it does: with a video tab to return to it goes back, otherwise it closes this tab.
  $('leaveLabel').textContent=toVideo?'Zpět na video':'Zavřít nastavení';
  async function leave(button){
    button.disabled=true;
    try{if(await saveAll())await (toVideo?backToVideo():closeSettings());}
    catch(e){status(e.message,true);}
    finally{button.disabled=false;}
  }
  $('back').hidden=!toVideo;
  $('back').addEventListener('click',()=>leave($('back')));
  $('leave').addEventListener('click',()=>leave($('leave')));
  $('saveAll').addEventListener('click',async()=>{$('saveAll').disabled=true;await saveAll();$('saveAll').disabled=false;});
  // Leaving the tab any other way (switching tabs, closing it) writes the edited field too.
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void Preferences.flush().catch(()=>{});});
  $('loadVoices').addEventListener('click',async()=>{
    const apiKey=$('elevenKey').value.trim();if(!apiKey){$('voiceMsg').textContent='Nejdřív vložte klíč.';return;}
    $('loadVoices').disabled=true;$('voiceMsg').textContent='Načítám hlasy…';
    try{
      const r=await chrome.runtime.sendMessage({type:'ELEVEN_VOICES',apiKey});if(r?.error)throw Error(r.error);
      const selected=$('elevenVoice').value;$('elevenVoice').replaceChildren();
      for(const v of r.voices||[])$('elevenVoice').add(new Option(v.name,v.id));
      if(r.voices?.some(v=>v.id===selected))$('elevenVoice').value=selected;
      $('voiceMsg').textContent='Načteno '+(r.voices?.length||0)+' hlasů.';
      if(r.voices?.length)await Preferences.save('elevenVoice');
    }catch(e){$('voiceMsg').textContent=e.message;}
    finally{$('loadVoices').disabled=false;}
  });
}
init().catch(e=>status('Nastavení nelze načíst: '+e.message,true));
