/* One-click full-video orchestration; runs in the page even after popup closes. */
class FullVideoDubbing {
  constructor(io) { this.io = io; this.run = null; this.text = ''; }
  status() { return {running: !!this.run, text: this.text, phase: this.run?.phase || 'idle', currentTime: this.run?.v.currentTime || 0, duration: this.run?.v.duration || 0}; }
  async start() {
    if (this.run) throw Error('Dabing celého videa už běží.');
    const v = this.io.video();
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) throw Error('Nejdřív načti běžné video s uvedenou délkou. Živý přenos není podporovaný.');
    if (this.io.ad()) throw Error('Nejdřív nech doběhnout reklamu a potom spusť dabing celého videa.');
    const settings = await this.io.settings();
    if (!settings.geminiKey) throw Error('Nejdřív zadej Gemini API klíč v nastavení.');
    if (this.run) throw Error('Dabing celého videa už běží.');
    const r = {v, id:this.io.id(), rate:v.playbackRate, loop:v.loop, muted:v.muted, volume:v.volume, phase:'starting'};
    this.run = r;
    this.text = 'Připravuji překlad a nahrávání…'; this.io.show(this.text);
    r.ended = () => { void this.complete(r); };
    r.play = () => { if (['finishing','reconnecting'].includes(r.phase)) v.pause(); };
    r.seek = () => { if (['playing','reconnecting'].includes(r.phase)) void this.cancel('Přetočení videa přerušilo automatický záznam. Uložena je pouze přehraná část.'); };
    r.rateChange = () => { if (r.phase === 'playing' && v.playbackRate !== 1) v.playbackRate = 1; };
    try {
      v.pause(); v.loop = false; v.playbackRate = 1; v.muted = false; v.volume = 1;
      v.currentTime = 0;
      // Wait for actual seek completion before preparing capture.
      if (v.seeking) await new Promise((resolve,reject) => {
        const timer = setTimeout(() => { v.removeEventListener('seeked',done); reject(Error('Video nelze přetočit na začátek.')); },10000);
        const done = () => { clearTimeout(timer); resolve(); }; v.addEventListener('seeked',done,{once:true});
      });
      if (this.run !== r) return;
      const ready = new Promise((resolve,reject) => { r.resolve = resolve; r.reject = reject; r.timeout = setTimeout(()=>reject(Error('Gemini se do 60 sekund nepřipravil.')),60000); });
      // Attach rejection handler immediately while waiting for the start acknowledgement.
      ready.catch(()=>{});
      const response = await this.io.send({type:'GEMINI_START',title:this.io.title(),apiKey:settings.geminiKey,lang:settings.targetLang,fullVideo:true});
      if (response?.error) throw Error(response.error);
      await ready; clearTimeout(r.timeout);
      if (this.run !== r) return;
      const recording = await this.io.send({type:'GEMINI_ARM_RECORDING'});
      if (recording?.error) throw Error(recording.error);
      if (this.run !== r) return;
      v.addEventListener('ended',r.ended); v.addEventListener('play',r.play); v.addEventListener('seeking',r.seek); v.addEventListener('ratechange',r.rateChange);
      r.phase = 'playing';
      this.io.active(true);
      r.watch = setInterval(() => {
        if (this.io.id() !== r.id || this.io.video() !== v) { void this.cancel('Změna videa přerušila záznam. Uložena je pouze přehraná část.'); return; }
        if (this.io.ad()) { void this.cancel('Reklama přerušila záznam. Uložena je pouze přehraná část.'); return; }
        if(r.phase === 'playing') this.text = 'Dabuji celé video: ' + Math.floor(v.currentTime / 60) + ' / ' + Math.ceil(v.duration / 60) + ' min';
      },1000);
      await v.play();
      this.text = 'Dabing celého videa běží. Na konci připravím MP4, MP3, SRT a MD.'; this.io.show(this.text);
    } catch(e) {
      if (this.run === r) await this.cancel(e.message);
      throw e;
    }
  }
  signal(kind,text) {
    const r=this.run; if (!r) return;
    if (kind === 'reconnecting' && r.phase === 'playing') {
      r.resumeAfterReconnect=!r.v.paused;r.phase='reconnecting';r.v.pause();this.text='Obnovuji spojení Gemini. Video je pozastavené.';this.io.show(this.text);
    }
    if (kind === 'ready') {
      r.resolve?.();
      if(r.phase==='reconnecting') {r.phase='playing';if(r.resumeAfterReconnect)r.v.play().catch(e=>this.cancel(e.message));this.text='Spojení obnoveno. Pokračuji v dabingu.';}
    }
    if (kind === 'err' || kind === 'record_limit') {
      if (r.phase === 'starting') r.reject?.(Error(text));
      else void this.cancel('Záznam přerušen: ' + text);
    }
  }
  async complete(r) {
    if (this.run !== r || r.phase !== 'playing') return;
    r.phase = 'finishing'; r.v.pause(); clearInterval(r.watch);
    this.text = 'Video skončilo. Dokončuji poslední větu a ukládám MP4, MP3, SRT a MD…'; this.io.show(this.text);
    try {
      const response = await this.io.send({type:'GEMINI_FINISH_FULL'});
      if (response?.error) throw Error(response.error);
      if (this.run !== r) return;
      this.text = 'Hotovo. Otevři rozšíření a stáhni video, zvuk, titulky SRT nebo přepis MD.';
    } catch(e) { this.text = 'Dokončení záznamu: ' + e.message; }
    if (this.run === r) { this.cleanup(r); this.io.show(this.text); }
  }
  async cancel(reason='Záznam zastaven. Ke stažení bude pouze přehraná část.') {
    const r=this.run; if (!r) return;
    this.text=reason; r.v.pause(); r.reject?.(Error(reason)); this.cleanup(r);
    try { await this.io.send({type:'GEMINI_STOP'}); } catch(e) { this.text += ' Uložení se nepodařilo potvrdit.'; }
    this.io.show(this.text);
  }
  cleanup(r) {
    clearTimeout(r.timeout); clearInterval(r.watch);
    r.v.removeEventListener('ended',r.ended); r.v.removeEventListener('play',r.play); r.v.removeEventListener('seeking',r.seek); r.v.removeEventListener('ratechange',r.rateChange);
    r.v.playbackRate=r.rate; r.v.loop=r.loop; r.v.muted=r.muted; r.v.volume=r.volume;
    this.run=null; this.io.active(false);
  }
}
