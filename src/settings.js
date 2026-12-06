const $=id=>document.getElementById(id);
function status(text,error=false){$('settingsStatus').textContent=text;$('settingsStatus').hidden=!text;$('settingsStatus').classList.toggle('error',error);}
function render(){
  const e=$('engine').value;
  $('builtinBox').hidden=e!=='builtin';$('azureBox').hidden=!['azure','auto'].includes(e);$('elevenBox').hidden=e!=='elevenlabs';
  $('ttsSettings').hidden=e==='gemini';$('pitchField').hidden=!['builtin','auto'].includes(e);
  for(const[range,output,f]of[['rate','rateVal',v=>v.toFixed(1)+'×'],['pitch','pitchVal',v=>v.toFixed(1)],['volume','volVal',v=>Math.round(v*100)+' %'],['duck','duckVal',v=>Math.round(v*100)+' %']])$(output).textContent=f(Number($(range).value));
}
function fillVoices(){
  const selected=Preferences.values.voiceURI,voices=window.speechSynthesis?.getVoices()||[];
  $('voice').replaceChildren(new Option('Automaticky',''));
  for(const v of voices)$('voice').add(new Option(v.name+' ('+v.lang+')',v.voiceURI));
  if(selected&&!voices.some(v=>v.voiceURI===selected))$('voice').add(new Option('Uložený hlas',selected));
  $('voice').value=selected||'';
}
async function init(){
  await Preferences.init(render,text=>status(text,!!text));fillVoices();
  $('versionLabel').textContent='v'+chrome.runtime.getManifest().version;
  if(window.speechSynthesis)speechSynthesis.onvoiceschanged=fillVoices;
  const returnId=new URL(location.href).searchParams.get('returnTabId');
  $('back').hidden=returnId===null;
  $('back').addEventListener('click',async()=>{
    $('back').disabled=true;
    try{
      await Preferences.save();
      const r=await chrome.runtime.sendMessage({type:'FOCUS_SOURCE_TAB',returnTabId:Number(returnId)});
      if(!r?.ok)throw Error(r?.error||'Kartu videa se nepodařilo aktivovat.');
      status('');
    }catch(e){status(e.message,true);}
    finally{$('back').disabled=false;}
  });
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
