/* YouTube Dabing CZ – content script
 * Čte titulky zobrazené v přehrávači a předčítá je nahlas (vestavěný / Azure / ElevenLabs).
 * Fronta zajišťuje, že se přečte KAŽDÁ věta (nic se nezahazuje).
 */
(() => {
  "use strict";

  const DEFAULTS = {
    enabled: false, targetLang: "cs", rate: 1.1, pitch: 1.0,
    volume: 1.0, voiceURI: "", muteOriginal: true, duckVolume: 0.2,
    ttsEngine: "gemini",
    elevenKey: "", elevenVoiceId: "21m00Tcm4TlvDq8ikWAM", elevenModel: "eleven_multilingual_v2",
    azureKey: "", azureRegion: "", azureVoice: "cs-CZ-VlastaNeural",
    geminiKey: "", geminiSubs: true,
    subSize: "m", subPosition: "bottom", subBackground: "semi", subColor: "yellow"
  };
  // Vzhled přeložených titulků Gemini (nastavení v okně rozšíření a v Nastavení).
  const SUB_SCALE = { s: 0.8, m: 1, l: 1.25, xl: 1.5 };
  const SUB_BACKGROUND = { none: "transparent", semi: "rgba(0,0,0,0.25)", dark: "rgba(0,0,0,0.75)" };
  const SUB_COLOR = { yellow: "#ffeb00", white: "#ffffff" };
  const SUB_KEYS = ["subSize", "subPosition", "subBackground", "subColor"];
  const END_TAIL_MS = 3000;   // po konci videa počkej, ať se dotáhne "ocásek" překladu do nahrávky
  const LANG_BCP = {
    cs: "cs-CZ", en: "en-US", de: "de-DE", sk: "sk-SK", pl: "pl-PL", es: "es-ES",
    fr: "fr-FR", it: "it-IT", pt: "pt-PT", nl: "nl-NL", ru: "ru-RU", uk: "uk-UA",
    ro: "ro-RO", hu: "hu-HU", el: "el-GR", tr: "tr-TR", sv: "sv-SE", da: "da-DK",
    fi: "fi-FI", no: "nb-NO", bg: "bg-BG", hr: "hr-HR", sr: "sr-RS", sl: "sl-SI",
    lt: "lt-LT", lv: "lv-LV", et: "et-EE", ja: "ja-JP", ko: "ko-KR", zh: "zh-CN",
    hi: "hi-IN", ar: "ar-SA", he: "he-IL", id: "id-ID", vi: "vi-VN", th: "th-TH"
  };

  let settings = { ...DEFAULTS };
  let active = false;
  let geminiError = "", geminiState = "idle", geminiModel = "";
  // Začátek placené relace Gemini (první „připraven“) pro odhad ceny v okně rozšíření.
  let geminiStartedAt = 0;
  function geminiSeconds() { return (active || fullVideo.run) && geminiStartedAt ? Math.round((Date.now() - geminiStartedAt) / 1000) : 0; }
  let video = null, prevVolume = null, injected = false;
  let activeEngine = null;   // skutečně použitý engine (kvůli režimu "auto")
  const ENGINE_NAMES = {gemini:'Gemini Live Translate',auto:'Automaticky podle titulků',azure:'Azure',elevenlabs:'ElevenLabs',builtin:'Hlas prohlížeče'};
  let modeRevision = 0, modeWork = Promise.resolve(), wantedActive = false, changingMode = false, speechGeneration = 0;
  let fullStartWork = null;
  let capObserver = null, capTimer = null, flushTimer = null, spokenWords = [], pending = "", noCapTimer = null, keepAlive = null;

  const queue = [];
  let playing = false, curAudio = null, warned = false;
  let ttsCtx = null, ttsComp = null, ttsGain = null;
  let gTop = "", gBottom = "", gBuf = "", gTimer = null, gClear = null;

  function loadSettings() {
    return new Promise((res) => {
      try { chrome.storage.sync.get(DEFAULTS, (s) => { settings = { ...DEFAULTS, ...s }; res(); }); }
      catch (e) { res(); }
    });
  }
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "sync") return;
    for (const k of Object.keys(c)) settings[k] = c[k].newValue ?? DEFAULTS[k];
    if (c.geminiSubs && !settings.geminiSubs) clearSub();
    if (SUB_KEYS.some(k => c[k]) && (gTop || gBottom)) renderSub();
    if ((c.ttsEngine || c.targetLang) && (active || wantedActive || fullVideo.run)) {
      void changeMode(true).catch(()=>{});
    }
    updateButtons();
  });
  const fullVideo = new FullVideoDubbing({
    video: () => attachVideo(), id: getVideoId, title: getVideoTitle,
    ad: () => !!document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting'),
    settings: async () => { await loadSettings(); return settings; },
    send: msg => chrome.runtime.sendMessage(msg), show: toast,
    active: value => { active = value; activeEngine = value ? 'gemini' : null; updateButtons(); }
  });
  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg?.type === 'DABING_FULL_START') {
      if (active || changingMode || wantedActive || fullVideo.run) { send({error:'Nejdřív zastav současný dabing.'}); return; }
      geminiError = ""; geminiState = "connecting"; geminiModel = ""; geminiStartedAt = 0;
      const work=fullVideo.start();fullStartWork=work;
      work.then(()=>send({ok:true,active})).catch(e=>{fullVideo.text=e.message;send({error:e.message});}).finally(()=>{if(fullStartWork===work)fullStartWork=null;});return true;
    }
    if (msg?.type === 'DABING_FULL_STATUS') { send(fullVideo.status()); return; }
    if (msg?.type === 'DABING_FULL_CANCEL') { changeMode(false).then(()=>send({ok:true})).catch(e=>send({error:e.message})); return true; }

    if (msg && msg.type === "DABING_TOGGLE") { toggle().then(() => send({active})).catch(e=>send({active,error:e.message})); return true; }
    if (msg && msg.type === "DABING_STATUS") { send({ active, changingMode, selectedEngine:settings.ttsEngine, videoId: getVideoId(), error: geminiError, engine: activeEngine, geminiState, geminiModel, geminiSeconds: geminiSeconds(), videoTitle: getVideoTitle(), duration: video?.duration || 0 }); return; }
    if (msg && msg.type === "DABING_GEMINI_STATUS") {
      if (activeEngine !== 'gemini' && !fullVideo.run) return;
      if (msg.model) geminiModel = msg.model;
      if (msg.kind === "ready") { geminiState = "ready"; if (!geminiStartedAt) geminiStartedAt = Date.now(); }
      if (msg.kind === "reconnecting") geminiState = "connecting";
      if (msg.kind === "err") geminiState = "error";
      const wasFull=!!fullVideo.run;fullVideo.signal(msg.kind, msg.text);
      if (msg.kind === "err") { geminiError = "Gemini: " + msg.text; toast(geminiError);if(!wasFull)void changeMode(false).catch(()=>{}); }
      else if (msg.kind === "info") toast("Gemini: " + msg.text);
      else if (msg.kind === "transcript") onGeminiTranscript(msg.text);
    }
  });

  function getVideoId() {
    const u = new URL(location.href);
    if (u.pathname === "/watch") return u.searchParams.get("v");
    const m = location.pathname.match(/\/(?:shorts|embed)\/([\w-]{11})/);
    return m ? m[1] : null;
  }
  const bcp = (l) => LANG_BCP[l] || l;
  function getVideoTitle() {
    const el = document.querySelector("h1.ytd-watch-metadata yt-formatted-string, h1.ytd-watch-metadata, ytd-watch-metadata #title");
    let t = el && el.textContent && el.textContent.trim();
    if (!t) t = (document.title || "").replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube\s*$/, "").trim();
    return t || "youtube-dabing";
  }

  function injectPageScript() {
    if (injected) return;
    injected = true;
    try {
      const s = document.createElement("script");
      s.src = chrome.runtime.getURL("src/inject.js");
      (document.head || document.documentElement).appendChild(s);
      s.addEventListener("load", () => s.remove());
    } catch (e) { injected = false; }
  }
  function requestEnable() {
    injectPageScript();
    window.postMessage({ __dabing: "enable", id: Math.random().toString(36).slice(2), lang: settings.targetLang }, "*");
  }
  function requestVolume(pct) {
    injectPageScript();
    window.postMessage({ __dabing: "vol", id: Math.random().toString(36).slice(2), value: pct }, "*");
  }
  function duckLevel() { return Math.max(0, Math.min(1, Number(settings.duckVolume))); }

  function readCaptionText() {
    const segs = document.querySelectorAll(".ytp-caption-segment");
    if (!segs.length) return "";
    return Array.from(segs).map((s) => s.textContent).join(" ").replace(/\s+/g, " ").trim();
  }
  function resetCaptions() {
    spokenWords = []; pending = "";
    clearTimeout(flushTimer); clearTimeout(capTimer);
  }
  function flushPending() {
    const p = pending.trim(); pending = "";
    if (p) enqueue(p);
  }
  // ze zobrazených (rolujících) titulků vyber jen NOVÁ slova podle překryvu
  function processCaptions() {
    if (!active) return;
    let t = readCaptionText()
      .replace(/\[[^\]]*\]/g, " ").replace(/\([^)]*\)/g, " ")
      .replace(/\s+/g, " ").trim();
    if (!t) return;
    if (noCapTimer) { clearTimeout(noCapTimer); noCapTimer = null; }
    const cur = t.split(" ").filter(Boolean);
    let k = 0;
    const maxK = Math.min(spokenWords.length, cur.length);
    for (let n = maxK; n >= 1; n--) {
      if (spokenWords.slice(-n).join(" ") === cur.slice(0, n).join(" ")) { k = n; break; }
    }
    const nw = cur.slice(k);
    if (!nw.length) return;
    spokenWords.push(...nw);
    if (spokenWords.length > 60) spokenWords = spokenWords.slice(-60);
    pending = pending ? pending + " " + nw.join(" ") : nw.join(" ");
    // vyřízni hotové věty (končící . ! ? …)
    let m;
    while ((m = pending.match(/^([\s\S]*?[.!?…])\s+([\s\S]*)$/))) { enqueue(m[1].trim()); pending = m[2]; }
    if (pending.length > 180) flushPending();
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flushPending, 900);   // po pauze dořekni zbytek
  }
  function onCaptionChange() {
    if (!active) return;
    clearTimeout(capTimer);
    capTimer = setTimeout(processCaptions, 150);
  }
  function startCaptionWatch() {
    stopCaptionWatch();
    const target = document.querySelector(".html5-video-player") || document.body;
    capObserver = new MutationObserver(onCaptionChange);
    capObserver.observe(target, { childList: true, subtree: true, characterData: true });
  }
  function stopCaptionWatch() {
    if (capObserver) { capObserver.disconnect(); capObserver = null; }
    clearTimeout(capTimer); clearTimeout(flushTimer);
  }

  // === HYBRIDNÍ AUTO-ENGINE ===
  // Skutečně použitý engine (v režimu "auto" se dopočítá při zapnutí).
  function curEngine() { return activeEngine || settings.ttsEngine; }

  // Zeptej se stránky (inject.js) na seznam titulkových stop videa.
  function queryTracks() {
    return new Promise((resolve) => {
      injectPageScript();
      const id = Math.random().toString(36).slice(2);
      let done = false;
      function h(ev) {
        if (ev.source !== window || !ev.data || ev.data.__dabing !== "res" || ev.data.id !== id) return;
        window.removeEventListener("message", h); done = true; resolve(ev.data.tracks || []);
      }
      window.addEventListener("message", h);
      let tries = 0;
      const ping = () => { if (done) return; window.postMessage({ __dabing: "req", id }, "*"); if (++tries < 6) setTimeout(ping, 300); };
      ping();
      setTimeout(() => { if (!done) { window.removeEventListener("message", h); resolve([]); } }, 2500);
    });
  }

  // Rozhodni engine: má-li video titulky a jazyk je čeština → levné (Azure/vestavěný),
  // jinak Gemini Live Translate (jediný, kdo umí bez titulků a jakýkoli jazyk).
  function resolveEngine(tracks) {
    const eng = settings.ttsEngine;
    if (eng !== "auto") return eng;
    const lang = settings.targetLang || "cs";
    const hasCaptions = !!(tracks && tracks.length);
    const azureOK = !!(settings.azureKey && settings.azureRegion);
    const geminiOK = !!settings.geminiKey;
    if (lang !== "cs") {
      // mimo češtinu je spolehlivý jen Gemini (Azure hlas je český, vestavěný závisí na OS)
      return geminiOK ? "gemini" : "builtin";
    }
    if (hasCaptions) return azureOK ? "azure" : "builtin";   // levné / zdarma
    return geminiOK ? "gemini" : "builtin";                    // bez titulků → Gemini
  }

  function isCloud() {
    const e = curEngine();
    return (e === "elevenlabs" && settings.elevenKey && settings.elevenVoiceId) ||
           (e === "azure" && settings.azureKey && settings.azureRegion);
  }
  function fetchCloudAudio(text) {
    return new Promise((resolve) => {
      let msg;
      if (curEngine() === "elevenlabs")
        msg = { type: "ELEVEN_TTS", apiKey: settings.elevenKey, voiceId: settings.elevenVoiceId, modelId: settings.elevenModel, text };
      else
        msg = { type: "AZURE_TTS", key: settings.azureKey, region: settings.azureRegion, voice: settings.azureVoice, text, rate: settings.rate };
      try {
        chrome.runtime.sendMessage(msg, (resp) => {
          if (chrome.runtime.lastError || !resp || resp.error || !resp.audio)
            resolve({ error: (resp && resp.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || "chyba" });
          else resolve({ audio: resp.audio });
        });
      } catch (e) { resolve({ error: String(e) }); }
    });
  }
  function enqueue(text) {
    if (!text) return;
    queue.push({ text, audio: isCloud() ? fetchCloudAudio(text) : null });
    if (queue.length > 20) queue.shift();
    if (!playing) drain();
  }
  function drain() {
    if (playing) return;
    const item = queue.shift();
    if (!item) { playing = false; return; }
    playing = true;const generation=speechGeneration;
    const next = () => { if(generation!==speechGeneration)return;playing = false; if (active) drain(); };
    if (item.audio) {
      item.audio.then((r) => {
        if (!active || generation!==speechGeneration) return;
        if (r && r.audio) playBase64(r.audio, next, generation);
        else {
          const error = (ENGINE_NAMES[curEngine()] || 'Dabing') + ': ' + (r?.error || 'Služba nevrátila zvuk.');
          void changeMode(false).then(()=>{geminiError=error;toast(error);}).catch(()=>{});
        }
      });
    } else {
      speakBuiltin(item.text, next);
    }
  }
  function speakBuiltin(text, onend) {
    if (!window.speechSynthesis) { onend && onend(); return; }
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : bcp(settings.targetLang);
    u.rate = Number(settings.rate) || 1.1;
    u.pitch = Number(settings.pitch) || 1.0;
    u.volume = Number(settings.volume) || 1.0;
    u.onend = onend; u.onerror = onend;
    try { window.speechSynthesis.speak(u); } catch (e) { onend && onend(); }
  }
  function ensureTtsCtx() {
    if (ttsCtx) return;
    try {
      ttsCtx = new (window.AudioContext || window.webkitAudioContext)();
      ttsComp = ttsCtx.createDynamicsCompressor();           // vyrovná kolísání hlasitosti
      ttsComp.threshold.value = -18; ttsComp.knee.value = 20; ttsComp.ratio.value = 4;
      ttsComp.attack.value = 0.004; ttsComp.release.value = 0.25;
      ttsGain = ttsCtx.createGain();
      ttsComp.connect(ttsGain); ttsGain.connect(ttsCtx.destination);
    } catch (e) { ttsCtx = null; }
  }
  async function playBase64(b64, onend, generation) {
    try {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
      stopAudio();
      const audio = new Audio(url);
      const rate = Math.min(2, Math.max(0.5, Number(settings.rate) || 1));
      audio.playbackRate = rate;
      try { audio.preservesPitch = true; audio.mozPreservesPitch = true; audio.webkitPreservesPitch = true; } catch (e) {}
      ensureTtsCtx();
      const vol = Number(settings.volume) || 1.0;
      if (ttsCtx) {
        try {
          if (ttsCtx.state === "suspended") ttsCtx.resume();
          // změř hlasitost klipu (RMS) a dorovnej na cílovou úroveň
          let clipGain = 1;
          try {
            const buf = await ttsCtx.decodeAudioData(bytes.buffer.slice(0));
            const ch = buf.getChannelData(0), N = ch.length, step = Math.max(1, Math.floor(N / 20000));
            let sum = 0, cnt = 0;
            for (let i = 0; i < N; i += step) { sum += ch[i] * ch[i]; cnt++; }
            const rms = Math.sqrt(sum / Math.max(1, cnt));
            if (rms > 0.0005) clipGain = Math.min(3.5, Math.max(0.35, 0.12 / rms));
          } catch (e) {}
          if (!active || generation!==speechGeneration) { try { URL.revokeObjectURL(url); } catch (e) {} if (onend) onend(); return; }
          ttsGain.gain.value = vol * clipGain;
          const node = ttsCtx.createMediaElementSource(audio);
          node.connect(ttsComp);
        } catch (e) { audio.volume = vol; }
      } else {
        audio.volume = vol;
      }
      const fin = () => { try { URL.revokeObjectURL(url); } catch (e) {} if (onend) onend(); };
      audio.onended = fin; audio.onerror = fin;
      curAudio = audio;
      audio.play().catch(() => fin());
    } catch (e) { onend && onend(); }
  }
  function stopAudio() { if (curAudio) { try { curAudio.pause(); } catch (e) {} curAudio = null; } }
  function clearSpeech() {
    speechGeneration++;
    queue.length = 0; playing = false;
    stopAudio();
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  }

  function getVoices() { return window.speechSynthesis ? window.speechSynthesis.getVoices() : []; }
  function pickVoice() {
    const voices = getVoices();
    if (settings.voiceURI) { const v = voices.find((v) => v.voiceURI === settings.voiceURI); if (v) return v; }
    const target = bcp(settings.targetLang).toLowerCase(), l2 = settings.targetLang.toLowerCase();
    const byLang = voices.filter((v) => v.lang.toLowerCase() === target || v.lang.toLowerCase().startsWith(l2));
    return byLang.find((v) => /google/i.test(v.name)) || byLang[0] || null;
  }
  function startKeepAlive() {
    stopKeepAlive();
    keepAlive = setInterval(() => {
      if (active && window.speechSynthesis && window.speechSynthesis.speaking) {
        try { window.speechSynthesis.resume(); } catch (e) {}
      }
      if (active && settings.muteOriginal) {
        const vv = document.querySelector("video.html5-main-video, video.video-stream, video");
        const d = duckLevel();
        if (vv && vv.volume > d + 0.02) { try { vv.volume = d; } catch (e) {} requestVolume(Math.round(d * 100)); }
      }
    }, 2500);
  }
  function stopKeepAlive() { if (keepAlive) { clearInterval(keepAlive); keepAlive = null; } }

  function attachVideo() {
    const v = document.querySelector("video.html5-main-video, video.video-stream, video");
    if (v && v !== video) {
      if (video) { video.removeEventListener("seeking", onSeek); video.removeEventListener("pause", onPause); video.removeEventListener("play", onPlay); video.removeEventListener("ended", onEnded); }
      video = v;
      video.addEventListener("seeking", onSeek);
      video.addEventListener("pause", onPause);
      video.addEventListener("play", onPlay);
      video.addEventListener("ended", onEnded);
    }
    return video;
  }
  function onSeek() { if (!active) return; resetCaptions(); clearSpeech(); }
  function onPause() { if (active && window.speechSynthesis) window.speechSynthesis.pause(); }
  function onPlay() { if (active && window.speechSynthesis) window.speechSynthesis.resume(); }
  // === AUTO-STOP === po konci videa zastav dabing (uloží nahrávku, šetří Gemini kredit)
  let endTimer = null;
  function onEnded() {
    if (fullVideo.run || !active) return;
    if (endTimer) clearTimeout(endTimer);
    toast("Video skončilo – dabing se za chvíli zastaví a uloží se nahrávka.");
    endTimer = setTimeout(() => {
      endTimer = null;
      const atEnd = !video || video.ended || (video.duration && video.currentTime >= video.duration - 0.7);
      if (active && atEnd) void changeMode(false).catch(()=>{});   // pokud sis přetočil zpět / pustil dál, nezastavuj
    }, END_TAIL_MS);
  }

  async function enableGemini() {
    attachVideo();geminiError='';geminiState='connecting';geminiModel='';geminiStartedAt=0;active=true;updateButtons();
    const resp=await chrome.runtime.sendMessage({type:'GEMINI_START',title:getVideoTitle(),apiKey:settings.geminiKey,lang:settings.targetLang});
    if(!resp || resp.error){
      const error=resp?.error||'Služba nepotvrdila spuštění.';
      throw Error(/invoked|activeTab/i.test(error)?'Pro Gemini nejdřív klikněte na ikonu rozšíření v liště Chromu a potom spusťte dabing.':error);
    }
    toast('Gemini Live Translate se připojuje.');
  }
  async function enable() {
    await loadSettings();
    geminiError="";
    // Explicit selections are never replaced by another provider.
    let tracks = [];
    if (settings.ttsEngine === "auto") { try { tracks = await queryTracks(); } catch (e) {} }
    activeEngine = resolveEngine(tracks);

    if (activeEngine === "gemini") {
      if (!settings.geminiKey.trim()) throw Error('Zadejte Gemini API klíč v nastavení.');
      await enableGemini();
      return;
    }

    if(activeEngine==='azure' && (!settings.azureKey.trim() || !settings.azureRegion.trim()))throw Error('Zadejte Azure klíč a region v nastavení.');
    if(activeEngine==='elevenlabs' && (!settings.elevenKey.trim() || !settings.elevenVoiceId))throw Error('Zadejte ElevenLabs klíč a vyberte hlas.');
    if(!['azure','elevenlabs','builtin'].includes(activeEngine))throw Error('Neznámý režim dabingu. Vyberte režim v nastavení.');
    // titulkové enginy (azure / elevenlabs / vestavěný)
    attachVideo();
    resetCaptions(); warned = false; queue.length = 0;
    requestEnable();   // zapni CC + překlad do cílového jazyka
    startCaptionWatch();
    startKeepAlive();
    if (settings.muteOriginal && video) {
      prevVolume = video.volume;
      const d = duckLevel();
      try { video.volume = d; } catch (e) {}
      requestVolume(Math.round(d * 100));
    }
    active = true;
    updateButtons();
    if (settings.ttsEngine === "auto") {
      const name = activeEngine === "azure" ? "Azure (levné)" : activeEngine === "elevenlabs" ? "ElevenLabs" : "vestavěný hlas (zdarma)";
      toast("Auto: titulky → " + name + ".");
    }
    clearTimeout(noCapTimer);
    noCapTimer = setTimeout(() => {
      if (active && !readCaptionText() && !queue.length) {
        toast("Nevidím titulky. Zapni je tlačítkem Titulky (CC). Pro češtinu: ozubené kolečko → Titulky → Automaticky přeložit → Čeština.");
      }
    }, 3000);
  }
  async function disable() {
    if (fullVideo.run) {
      const starting=fullStartWork;await fullVideo.cancel();
      // A start acknowledgement can arrive after cancellation. Drain it before
      // switching provider so that the old capture cannot appear after the new one.
      if(starting){await starting.catch(()=>{});await chrome.runtime.sendMessage({type:'GEMINI_STOP'});}
    }
    const stopGemini = activeEngine === "gemini";
    active = false;
    geminiState = "idle";
    activeEngine = null;

    clearSub();
    stopCaptionWatch(); stopKeepAlive();
    clearTimeout(noCapTimer); noCapTimer = null;
    resetCaptions();
    clearSpeech();
    if (video && prevVolume !== null) {
      try { video.volume = prevVolume; } catch (e) {}
      requestVolume(Math.round(prevVolume * 100));
      prevVolume = null;
    }
    updateButtons();
    if(stopGemini)await chrome.runtime.sendMessage({type:'GEMINI_STOP'});
  }
  function changeMode(run) {
    wantedActive=run;const revision=++modeRevision;
    changingMode=true;updateButtons();
    modeWork=modeWork.catch(()=>{}).then(async()=>{
      if(revision!==modeRevision)return;
      const wasFull=!!fullVideo.run, resume=wasFull && !attachVideo()?.paused;
      try{
        await disable();
        if(revision!==modeRevision || !wantedActive)return;
        await enable();
        if(revision!==modeRevision){await disable();return;}
        if(wasFull){
          if(resume)await video.play();
          toast('Záznam celého videa byl dokončen po přehrané části. Pokračuje '+ENGINE_NAMES[activeEngine]+'.');
        }
      }catch(e){
        if(revision===modeRevision)wantedActive=false;
        await disable().catch(()=>{});
        geminiError=e.message||'Dabing nelze spustit.';toast(geminiError);throw e;
      }finally{if(revision===modeRevision){changingMode=false;updateButtons();}}
    });
    return modeWork;
  }
  function toggle() { return changeMode(!(wantedActive || active || fullVideo.run)); }

  function svgIcon() {
    return `<svg height="100%" viewBox="0 0 36 36" width="100%" fill="currentColor" aria-hidden="true">
      <path d="M8 15v6h4l5 5V10l-5 5H8z"></path>
      <path d="M20 13.5c1.6 1 1.6 8 0 9" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"></path>
      <path d="M22.5 11c3 1.8 3 12.2 0 14" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"></path>
    </svg>`;
  }

  const BTN_ID = "dabing-cz-btn";
  function ensurePlayerButton() {
    const controls = document.querySelector(".ytp-right-controls");
    if (!controls || document.getElementById(BTN_ID)) return;
    const btn = document.createElement("button");
    btn.id = BTN_ID; btn.className = "ytp-button dabing-cz-button";
    btn.setAttribute("aria-label", "Dabing CZ");
    btn.innerHTML = `<span class="dabing-cz-icon">${svgIcon()}</span><span class="dabing-cz-badge">DAB</span>`;
    btn.addEventListener("click", (e) => { e.stopPropagation(); void toggle().catch(()=>{}); });
    const cc = controls.querySelector(".ytp-subtitles-button");
    if (cc && cc.parentElement) cc.parentElement.insertBefore(btn, cc);
    else { const left = controls.querySelector(".ytp-right-controls-left") || controls; left.insertBefore(btn, left.firstChild); }
    updateButtons();
  }

  // Tlačítko „T“ vedle tlačítka DAB: zapne a vypne přeložené titulky Gemini. Vidět je jen v režimu Gemini.
  const SBTN_ID = "dabing-cz-subsbtn";
  function ensureSubsButton() {
    const dab = document.getElementById(BTN_ID);
    if (!dab || document.getElementById(SBTN_ID)) return;
    const btn = document.createElement("button");
    btn.id = SBTN_ID; btn.className = "ytp-button dabing-cz-button dabing-cz-subsbutton";
    btn.innerHTML = `<span class="dabing-cz-icon"><svg height="100%" viewBox="0 0 36 36" width="100%" fill="currentColor" aria-hidden="true"><rect x="7" y="10" width="22" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"></rect><path d="M12.5 14h11v2.2h-4.3V23h-2.4v-6.8h-4.3z"></path></svg></span>`;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      try { void chrome.storage.sync.set({ geminiSubs: !settings.geminiSubs }); } catch (err) { toast("Titulky nelze přepnout. Obnovte stránku."); }
    });
    dab.insertAdjacentElement("afterend", btn);
    updateButtons();
  }

  const ABTN_ID = "dabing-cz-actionbtn";
  function findActionRow() {
    const direct = Array.from(document.querySelectorAll(
      "ytd-watch-metadata #top-level-buttons-computed, #actions #top-level-buttons-computed, #menu #top-level-buttons-computed"
    )).find((r) => r && r.offsetParent !== null);
    if (direct) return direct;
    const labels = ["sdíl", "share", "notebook", "ulož", "save", "stáhn", "download"];
    const btns = document.querySelectorAll("ytd-watch-metadata button, ytd-watch-metadata a");
    for (const b of btns) {
      const al = (b.getAttribute("aria-label") || b.textContent || "").toLowerCase();
      if (labels.some((l) => al.includes(l)) && b.offsetParent !== null) {
        let p = b;
        for (let i = 0; i < 5 && p && p.parentElement; i++) {
          p = p.parentElement;
          if (p.childElementCount >= 2 && p.offsetParent !== null) return p;
        }
      }
    }
    return null;
  }
  function ensureActionButton() {
    if (document.getElementById(ABTN_ID)) return;
    const row = findActionRow();
    if (!row) return;
    const b = document.createElement("button");
    b.id = ABTN_ID; b.className = "dabing-cz-actionbtn";
    b.innerHTML = `<span class="dabing-cz-aicon">${svgIcon()}</span><span class="dabing-cz-actionlabel">DAB</span>`;
    b.addEventListener("click", (e) => { e.stopPropagation(); void toggle().catch(()=>{}); });
    row.appendChild(b);
    updateButtons();
  }

  const FBTN_ID = "dabing-cz-float";
  function ensureFloatButton() {
    let f = document.getElementById(FBTN_ID);
    const haveAction = !!document.getElementById(ABTN_ID);
    if (haveAction || !getVideoId()) { if (f) f.remove(); return; }
    if (f) return;
    f = document.createElement("button");
    f.id = FBTN_ID;
    f.innerHTML = `<span class="dabing-cz-aicon">${svgIcon()}</span><span class="dabing-cz-flabel">DAB</span>`;
    f.addEventListener("click", (e) => { e.stopPropagation(); void toggle().catch(()=>{}); });
    document.body.appendChild(f);
    updateButtons();
  }
  function ensureUI() {
    try { ensurePlayerButton(); } catch (e) {}
    try { ensureSubsButton(); } catch (e) {}
    try { ensureActionButton(); } catch (e) {}
    try { ensureFloatButton(); } catch (e) {}
  }

  function updateButtons() {
    const name=ENGINE_NAMES[changingMode?settings.ttsEngine:(activeEngine||settings.ttsEngine)]||'Dabing';
    const label=(changingMode?'Přepínám · ':active?'● ':'')+name;
    const tip=(changingMode?'Přepínám':active?'Vypnout':'Spustit')+' '+name+' ('+(settings.targetLang||'').toUpperCase()+')';
    for(const [id,selector]of [[BTN_ID,'.dabing-cz-badge'],[ABTN_ID,'.dabing-cz-actionlabel'],[FBTN_ID,'.dabing-cz-flabel']]){
      const button=document.getElementById(id);if(!button)continue;
      button.classList.toggle('dabing-cz-active',active);button.classList.toggle('dabing-cz-loading',changingMode);
      button.title=tip;button.setAttribute('aria-label',tip);button.setAttribute('aria-pressed',String(active));
      const buttonLabel=id===BTN_ID||id===ABTN_ID?'DAB':label;
      const text=button.querySelector(selector);if(text && text.textContent!==buttonLabel)text.textContent=buttonLabel;
    }
    const subs=document.getElementById(SBTN_ID);
    if(subs){
      const on=!!settings.geminiSubs,tipSubs=on?'Skrýt přeložené titulky':'Zobrazit přeložené titulky';
      subs.hidden=(activeEngine||settings.ttsEngine)!=='gemini';
      // Styl lišty má display s !important; skrytí ho musí přebít.
      if(subs.hidden)subs.style.setProperty('display','none','important');else subs.style.removeProperty('display');
      subs.classList.toggle('dabing-cz-active',on);subs.title=tipSubs;subs.setAttribute('aria-label',tipSubs);subs.setAttribute('aria-pressed',String(on));
    }
  }

  let subHost = null;
  const subResize = new ResizeObserver(() => { if (gTop || gBottom) renderSub(); });
  function renderSub() {
    const host = document.querySelector(".html5-video-player") || document.body;
    if (subHost !== host) { subResize.disconnect(); subHost = host; subResize.observe(host); }
    let el = document.getElementById("dabing-cz-subs");
    if (!gTop && !gBottom) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "dabing-cz-subs"; }
    if (el.parentElement !== host) host.appendChild(el);
    const scale = SUB_SCALE[settings.subSize] || 1;
    let fontSize = Math.round(Math.min(36, Math.max(18, host.clientWidth * 0.027)) * scale);
    el.style.fontSize = fontSize + "px";
    el.style.bottom = settings.subPosition === "high" ? "22%" : "78px";
    el.style.background = SUB_BACKGROUND[settings.subBackground] || SUB_BACKGROUND.semi;
    el.style.color = SUB_COLOR[settings.subColor] || SUB_COLOR.yellow;
    const latest = gTop || gBottom;
    el.textContent = latest;
    const fits = (lines) => {
      const style = getComputedStyle(el);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      return el.scrollHeight - padding <= parseFloat(style.lineHeight) * lines + 1;
    };
    // Předchozí větu ponech jen tehdy, když se obě opravdu vejdou.
    if (gTop && gBottom && fits(1)) {
      el.textContent = gBottom;
      el.appendChild(document.createElement("br"));
      el.appendChild(document.createTextNode(gTop));
      if (!fits(2)) el.textContent = latest;
    }
    // Dlouhou větu zachovej celou; zmenši písmo místo dalších řádků.
    while (!fits(2) && fontSize > 1) {
      fontSize -= 1;
      el.style.fontSize = fontSize + "px";
    }
  }
  function pushLine(str) {
    str = (str || "").trim(); if (!str) return;
    gBottom = gTop; gTop = str;   // gTop = nejnovější (dole), gBottom = předchozí (nahoře)
    renderSub();
  }
  function onGeminiTranscript(t) {
    if (!settings.geminiSubs || !t) return;
    gBuf += t;
    let m;
    while ((m = gBuf.match(/^([\s\S]*?[.!?…])(\s+[\s\S]*|)$/))) {
      pushLine(m[1]);
      gBuf = m[2].replace(/^\s+/, "");
      if (!gBuf) break;
    }
    clearTimeout(gTimer);
    gTimer = setTimeout(() => { if (gBuf.trim()) { pushLine(gBuf.trim()); gBuf = ""; } }, 1200);
    clearTimeout(gClear);
    gClear = setTimeout(clearSub, 9000);
  }
  function clearSub() { clearTimeout(gTimer); clearTimeout(gClear); gTop = ""; gBottom = ""; gBuf = ""; renderSub(); }
  function toast(text) {
    let el = document.getElementById("dabing-cz-toast");
    if (!el) { el = document.createElement("div"); el.id = "dabing-cz-toast"; document.body.appendChild(el); }
    el.textContent = text; el.classList.add("show");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 6000);
  }

  function onNavigate() {
    resetCaptions(); attachVideo(); ensureUI();
  }
  document.addEventListener("yt-navigate-finish", onNavigate);
  window.addEventListener("yt-page-data-updated", onNavigate);
  new MutationObserver(() => ensureUI()).observe(document.body, { childList: true, subtree: true });

  if (window.speechSynthesis) { window.speechSynthesis.onvoiceschanged = () => {}; getVoices(); }

  loadSettings().then(() => {
    injectPageScript(); attachVideo(); ensureUI();
    if (!fullVideo.run && settings.enabled && getVideoId()) setTimeout(() => { void changeMode(true).catch(()=>{}); }, 1800);
  });
})();
