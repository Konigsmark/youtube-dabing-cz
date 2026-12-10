/* Utlumení řeči v původním zvuku pod dabingem Gemini. Bez umělé inteligence, jen filtry Web Audio.
 * Stereo: řeč bývá namíchaná doprostřed, hudba a ruchy do stran. Rozdíl (L − R) / 2 střed vyruší. Basy, které
 *   rozdíl vyruší také, se doplní ze středu přes dolní propust do 150 Hz. Výsledek hraje stejně do obou
 *   reproduktorů (opačná fáze vlevo a vpravo by se na jednom reproduktoru vyrušila).
 * Mono (L = R, typicky webinář): rozdíl je ticho, takže se místo něj potlačí pásmo řeči 250–4000 Hz;
 *   zůstanou basy a výšky.
 * Cesta se volí průběžně podle poměru síly rozdílu a středu. Změna platí až po třech stejných měřeních
 * za sebou, ticho se nepočítá, takže zvuk mezi cestami nepřeskakuje. */
const VoiceCut = (() => {
  const BASS_HZ = 150, SPEECH_LOW_HZ = 250, SPEECH_HIGH_HZ = 4000;
  const STEREO_RATIO = 0.1;          // rozdíl nejvýš 20 dB pod středem = stereo
  const SILENCE_RMS = 0.003, CHECK_MS = 500, STABLE_CHECKS = 3, FADE = 0.08, FFT = 2048;

  function rms(analyser, buf) {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    return Math.sqrt(sum / buf.length);
  }

  function create(ctx, source, on, onMethod = () => {}) {
    const nodes = [];
    const gain = value => { const g = ctx.createGain(); g.gain.value = value; nodes.push(g); return g; };
    const filter = (type, hz) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = Math.SQRT1_2; nodes.push(f); return f; };
    const output = gain(1);

    // Bez utlumení: originál beze změny.
    const raw = gain(1); source.connect(raw); raw.connect(output);

    // Stereo cesta: střed = (L + R) / 2, rozdíl = (L − R) / 2.
    const split = ctx.createChannelSplitter(2); nodes.push(split);
    const mid = gain(0.5), side = gain(0.5), invertR = gain(-1);
    source.connect(split);
    split.connect(mid, 0); split.connect(mid, 1);
    split.connect(side, 0); split.connect(invertR, 1); invertR.connect(side);
    const bass1 = filter('lowpass', BASS_HZ), bass2 = filter('lowpass', BASS_HZ);
    mid.connect(bass1); bass1.connect(bass2);
    const stereo = gain(0); side.connect(stereo); bass2.connect(stereo); stereo.connect(output);

    // Mono cesta: zůstane jen pod 250 Hz a nad 4000 Hz (dva filtry za sebou = strmější hrana).
    const low1 = filter('lowpass', SPEECH_LOW_HZ), low2 = filter('lowpass', SPEECH_LOW_HZ);
    const high1 = filter('highpass', SPEECH_HIGH_HZ), high2 = filter('highpass', SPEECH_HIGH_HZ);
    const mono = gain(0);
    source.connect(low1); low1.connect(low2); low2.connect(mono);
    source.connect(high1); high1.connect(high2); high2.connect(mono);
    mono.connect(output);

    // Měření: síla středu a rozdílu.
    const midMeter = ctx.createAnalyser(), sideMeter = ctx.createAnalyser(); nodes.push(midMeter, sideMeter);
    midMeter.fftSize = sideMeter.fftSize = FFT;
    mid.connect(midMeter); side.connect(sideMeter);
    const buf = new Float32Array(FFT);

    let enabled = !!on, method = '', candidate = '', count = 0, reported = '';
    function apply() {
      const now = ctx.currentTime;
      const weights = [[raw, enabled ? 0 : 1], [stereo, enabled && method === 'stereo' ? 1 : 0], [mono, enabled && method !== 'stereo' ? 1 : 0]];
      for (const [node, value] of weights) {
        try { node.gain.cancelScheduledValues(now); node.gain.setTargetAtTime(value, now, FADE); } catch (e) { node.gain.value = value; }
      }
    }
    function announce() { if (enabled && method && method !== reported) { reported = method; onMethod(method); } }
    function check() {
      const midLevel = rms(midMeter, buf), sideLevel = rms(sideMeter, buf);
      if (midLevel < SILENCE_RMS && sideLevel < SILENCE_RMS) return;
      const next = sideLevel >= midLevel * STEREO_RATIO ? 'stereo' : 'mono';
      if (next === method) { candidate = ''; count = 0; return; }
      if (next !== candidate) { candidate = next; count = 1; } else count++;
      if (count < STABLE_CHECKS) return;
      method = next; candidate = ''; count = 0; apply(); announce();
    }
    function set(value) { enabled = !!value; if (!enabled) reported = ''; apply(); announce(); }
    const timer = setInterval(check, CHECK_MS);
    apply();
    function dispose() {
      clearInterval(timer);
      for (const node of nodes) { try { node.disconnect(); } catch (e) {} }
    }
    return { output, set, check, dispose, get method() { return method; }, get enabled() { return enabled; } };
  }

  function describe(method) {
    return method === 'stereo'
      ? 'Utlumení řeči: stereo zvuk, odečítám střed s řečí. Hudba a ruchy ze stran zůstávají.'
      : 'Utlumení řeči: mono zvuk, tlumím pásmo řeči. Zůstanou basy a výšky.';
  }

  return { create, describe, STEREO_RATIO, STABLE_CHECKS };
})();
