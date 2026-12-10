/* 0.27.0: ovládání přeložených titulků (okno, Nastavení, tlačítko T na liště), větší písmo.
 * Z 0.26.0: utlumení řeči v původním zvuku (stereo: odečtení středu, mono: potlačení pásma řeči).
 * Z 0.25.0: původní zvuk pod dabingem Gemini (poslech i volitelně nahrávka). Z 0.24.0:
 * hlasitost dabingu (− / +, zesílení s omezovačem), 30 hlasů Gemini 4, odhad ceny.
 * Bez sítě a bez API klíče. Část A napodobí Web Audio a WebSocket, část B běží v Edge s napodobeným chrome.*,
 * část C načte rozbalený balíček jako skutečné rozšíření v Edge.
 * Použití: node test-0.24.0.cjs <složka s rozbaleným balíčkem> <složka pro dočasný profil> */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const {chromium} = require('C:/Users/Konigsmark/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const extension = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const profileRoot = path.resolve(process.argv[3] || require('node:os').tmpdir());
const src = name => fs.readFileSync(path.join(extension, 'src', name), 'utf8');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-3, msg + ': ' + a + ' ≠ ' + b);

/* ---------- A. Hlasy a offscreen (napodobené Web Audio) ---------- */
async function partA() {
  const voices = vm.runInNewContext(src('gemini-voices.js') + '\nGeminiVoices');
  const list = voices.list();
  assert.equal(list.length, 30, '30 hlasů');
  assert.equal(list.filter(v => v.female).length, 14, '14 ženských podle tabulky Googlu');
  assert.equal(new Set(list.map(v => v.id)).size, 30, 'žádný hlas dvakrát');
  assert.equal(voices.resolve('male'), 'Charon'); assert.equal(voices.resolve('female'), 'Kore');
  assert.equal(voices.resolve('Puck'), 'Puck'); assert.equal(voices.resolve('auto'), '');
  assert.equal(voices.resolve('voices/../x'), '', 'neznámé jméno se Googlu nepošle'); assert.equal(voices.resolve(undefined), '');
  assert.deepEqual(['auto', 'male', 'female', 'Puck', 'Nesmysl'].map(voices.mode), ['auto', 'male', 'female', 'custom', 'auto']);
  assert.equal(voices.describe('Puck'), 'Puck · muž — svižný'); assert.equal(voices.describe('Leda'), 'Leda · žena — mladistvý');

  function fresh() {
    const box = { sent: [], reports: [], nodes: [], recordedFrom: null, listeners: [] };
    class Param { constructor(v) { this.value = v; this.calls = []; } cancelScheduledValues(t) { this.calls.push(['cancel', t]); } setTargetAtTime(v, t, c) { this.calls.push(['target', v, t, c]); this.value = v; } }
    class Node { constructor(kind) { this.kind = kind; this.out = []; box.nodes.push(this); } connect(n) { this.out.push(n); return n; } disconnect() { this.out = []; this.disconnected = true; } }
    class Ctx {
      constructor() { this.sampleRate = 48000; this.currentTime = 5; this.state = 'running'; this.destination = new Node('destination'); this.audioWorklet = { async addModule() {} }; }
      async resume() {} async close() {}
      createGain() { const n = new Node('gain'); n.gain = new Param(1); return n; }
      createDynamicsCompressor() { const n = new Node('compressor'); for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(0); return n; }
      createMediaStreamSource() { return new Node('source'); }
      createChannelSplitter() { return new Node('splitter'); }
      createBiquadFilter() { const n = new Node('filter'); n.frequency = new Param(0); n.Q = new Param(0); return n; }
      createAnalyser() { const n = new Node('analyser'); n.getFloatTimeDomainData = () => {}; return n; }
      createBuffer() { return { copyToChannel() {}, duration: 0.1 }; }
      createBufferSource() { const n = new Node('buffer'); n.start = () => {}; return n; }
    }
    const context = vm.createContext({
      chrome: { runtime: { onMessage: { addListener(f) { box.listeners.push(f); } }, sendMessage(m) { box.reports.push(m); }, getURL: x => x } },
      navigator: { mediaDevices: { async getUserMedia() { return { getTracks: () => [{ stop() {} }] }; } } },
      DubRecording: { configure() {}, async finish() {}, startSubtitles() {}, caption() {}, async begin(ctx, gain) { box.recordedFrom = gain; } },
      AudioContext: Ctx, AudioWorkletNode: class extends Node { constructor() { super('worklet'); this.port = {}; } },
      WebSocket: class { constructor() { box.ws = this; } send(v) { box.sent.push(JSON.parse(v)); } close() {} },
      setTimeout, clearTimeout, setInterval, clearInterval, Blob, Float32Array, btoa: v => Buffer.from(v, 'binary').toString('base64'), atob: v => Buffer.from(v, 'base64').toString('binary'),
    });
    vm.runInContext(src('gemini-voices.js') + '\n' + src('voice-cut.js') + '\n' + src('offscreen.js') + '\nWebSocket.OPEN=1;', context);
    box.run = text => vm.runInContext(text, context);
    box.message = msg => new Promise(done => { const resolve = v => done(v === undefined ? v : JSON.parse(JSON.stringify(v))); const r = box.listeners[0]({ target: 'offscreen', ...msg }, {}, resolve); if (r !== true && !['GEMINI_OFFSCREEN_GAIN', 'GEMINI_OFFSCREEN_ORIGINAL', 'GEMINI_OFFSCREEN_VOICECUT'].includes(msg.type)) resolve(undefined); });
    box.setup = () => { box.ws.onopen(); return box.sent[box.sent.length - 1].setup; };
    return box;
  }
  const start = (box, opts) => box.message({ type: 'GEMINI_OFFSCREEN_START', streamId: 's', apiKey: 'fake-key', lang: 'cs', model: 'g4', voice: 'auto', ...opts });

  // 1. Hlas ze seznamu jde do nastavení relace Gemini 4; Gemini 3.5 ho nedostane.
  let t = fresh(), t2; assert.deepEqual(await start(t, { voice: 'Puck' }), { ok: true });
  assert.equal(t.setup().generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Puck');
  t = fresh(); await start(t, { voice: 'female' }); assert.equal(t.setup().generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');
  t = fresh(); await start(t, { voice: 'Puck', model: 'g35' }); assert.equal(t.setup().generationConfig.speechConfig, undefined);
  t = fresh(); await start(t, { voice: 'nesmysl' }); assert.equal(t.setup().generationConfig.speechConfig, undefined, 'neznámý hlas = napodobit');

  // 2. Řetězec: outGain → listenGain → omezovač → reproduktory; nahrávka odebírá outGain, tedy bez hlasitosti poslechu.
  t = fresh(); await start(t, { gain: 6, record: true });
  const [outGain, listenGain] = t.run('[outGain, listenGain]'), limiter = t.run('limiter');
  assert.equal(outGain.gain.value, 1); near(listenGain.gain.value, Math.pow(10, 6 / 20), '+6 dB');
  assert.deepEqual([outGain.out[0], listenGain.out[0], limiter.out[0]], [listenGain, limiter, t.run('outCtx.destination')]);
  assert.equal(limiter.threshold.value, -1); assert.equal(limiter.ratio.value, 20);
  assert.equal(t.recordedFrom, outGain, 'nahrávka MP4/MP3 bere zvuk před hlasitostí poslechu');

  // 3. Změna během běhu je plynulá a omezená na −24 až +12 dB; nesmysl = 0 dB.
  assert.deepEqual(await t.message({ type: 'GEMINI_OFFSCREEN_GAIN', db: -6 }), { ok: true, db: -6 });
  const last = listenGain.gain.calls[listenGain.gain.calls.length - 1];
  assert.equal(last[0], 'target'); near(last[1], Math.pow(10, -6 / 20), '−6 dB'); assert.equal(last[2], 5);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_GAIN', db: 30 })).db, 12);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_GAIN', db: -99 })).db, -24);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_GAIN', db: 'abc' })).db, 0);
  t = fresh(); await start(t, {}); near(t.run('listenGain.gain.value'), 1, 'bez nastavení 0 dB');

  // 4. Zastavení odpojí celý řetězec; změna hlasitosti bez běžícího dabingu nespadne.
  await t.message({ type: 'GEMINI_OFFSCREEN_STOP' });
  assert.equal(t.run('listenGain'), null); assert.equal(t.run('limiter'), null);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_GAIN', db: 3 })).db, 3);

  // 5. Původní zvuk: bez nastavení ticho (jako dřív); jinak ze záchytu karty přes origGain do omezovače.
  t = fresh(); await start(t, {});
  assert.equal(t.run('origGain.gain.value'), 0, 'výchozí stav = jen dabing');
  t = fresh(); await start(t, { original: 20, record: true });
  const [origSrc, origGain] = t.run('[origSrc, origGain]');
  near(origGain.gain.value, 0.2, '20 %'); assert.equal(origGain.out[0], t.run('limiter'));
  assert.deepEqual(t.run('voiceCut.output.out'), [origGain], 'originál jde přes utlumení řeči'); assert.ok(origSrc.out.length >= 4, 'záchyt napájí všechny cesty');
  assert.equal(t.run('voiceCut.enabled'), false, 'utlumení je výchozí vypnuté');
  assert.equal(t.recordedFrom, t.run('outGain'), 'bez volby nahrávka obsahuje jen dabing'); assert.equal(t.run('origRec'), null);

  // 6. Nahrávka s původním zvukem: dabing + originál ve stejné síle jako poslech se sejdou v recordTap.
  t = fresh(); await start(t, { original: 20, record: true, recordOriginal: true });
  const [o2, tap, rec, src2, og2] = t.run('[outGain, recordTap, origRec, origSrc, origGain]');
  assert.notEqual(tap, o2); assert.equal(t.recordedFrom, tap, 'nahrávka bere smíchaný zvuk');
  assert.ok(o2.out.includes(tap) && o2.out.includes(t.run('listenGain')), 'dabing jde do poslechu i do nahrávky');
  assert.deepEqual(t.run('voiceCut.output.out'), [og2, rec], 'nahrávka dostane stejně upravený originál'); assert.equal(rec.out[0], tap); near(rec.gain.value, 0.2, 'nahrávka 20 %');
  t2 = fresh(); await start(t2, { original: 20, recordOriginal: true });
  assert.equal(t2.run('origRec'), null, 'bez nahrávání se nic nepřimíchává');

  // 7. Změna během běhu: poslech i nahrávka plynule, omezeno na 0–50 %; nesmysl = 0.
  assert.deepEqual(await t.message({ type: 'GEMINI_OFFSCREEN_ORIGINAL', pct: 35 }), { ok: true, pct: 35 });
  for (const node of [og2, rec]) { const c = node.gain.calls[node.gain.calls.length - 1]; assert.equal(c[0], 'target'); near(c[1], 0.35, '35 %'); }
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_ORIGINAL', pct: 80 })).pct, 50);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_ORIGINAL', pct: -5 })).pct, 0);
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_ORIGINAL', pct: 'x' })).pct, 0);
  // 8. Utlumení řeči: ze startu i za běhu.
  assert.deepEqual(await t.message({ type: 'GEMINI_OFFSCREEN_VOICECUT', on: true }), { ok: true, on: true }); assert.equal(t.run('voiceCut.enabled'), true);
  await t.message({ type: 'GEMINI_OFFSCREEN_STOP' });
  assert.ok(t.run('[origSrc, origGain, origRec, recordTap, voiceCut]').every(v => v === null), 'zastavení odpojí originál');
  t2 = fresh(); await start(t2, { original: 20, voiceCut: true }); assert.equal(t2.run('voiceCut.enabled'), true, 'zapnuto už při startu');
  await t2.message({ type: 'GEMINI_OFFSCREEN_STOP' });
  assert.deepEqual(await t2.message({ type: 'GEMINI_OFFSCREEN_VOICECUT', on: false }), { ok: true, on: false }, 'změna bez běhu nespadne');
  assert.equal((await t.message({ type: 'GEMINI_OFFSCREEN_ORIGINAL', pct: 10 })).pct, 10, 'změna bez běhu nespadne');
  console.log('PASS A: 30 hlasů, hlasitost dabingu s omezovačem, původní zvuk 0–50 % v poslechu a volitelně v nahrávce, utlumení řeči zapojené a přepínatelné');
}

/* ---------- B. Odhad ceny: doba běhu v obsahu karty (Edge, napodobené chrome.*) ---------- */
async function partB(browser) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://www.youtube.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>Test - YouTube</title><div class="html5-video-player"><video></video><div class="ytp-right-controls"><button class="ytp-subtitles-button"></button></div></div>' }));
  await page.addInitScript(() => {
    window.store = { geminiKey: 'fake', ttsEngine: 'gemini' }; window.storageHandlers = []; window.messageHandlers = [];
    window.chrome = { storage: { onChanged: { addListener: f => storageHandlers.push(f) }, sync: { get: (d, cb) => { const v = { ...d, ...store }; if (cb) cb(v); return Promise.resolve(v); } } },
      runtime: { getURL: () => 'data:text/javascript,', onMessage: { addListener: f => messageHandlers.push(f) }, sendMessage: (m, cb) => { const r = Promise.resolve({ ok: true }); if (cb) r.then(cb); return r; } } };
    window.ask = msg => new Promise(resolve => messageHandlers.forEach(f => f(msg, {}, resolve)));
    window.tell = msg => messageHandlers.forEach(f => f(msg, {}, () => {}));
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {} } });
  });
  await page.goto('https://www.youtube.com/watch?v=test1234567');
  await page.addScriptTag({ content: src('full-video.js') }); await page.addScriptTag({ content: src('content.js') });
  const status = () => page.evaluate(() => ask({ type: 'DABING_STATUS' }));
  assert.equal((await status()).geminiSeconds, 0);
  assert.equal((await page.evaluate(() => ask({ type: 'DABING_TOGGLE' }))).active, true);
  await page.waitForTimeout(1100);
  assert.equal((await status()).geminiSeconds, 0, 'před „připraven“ se nepočítá');
  await page.evaluate(() => tell({ type: 'DABING_GEMINI_STATUS', kind: 'ready', text: 'ok', model: 'g4' }));
  await page.waitForTimeout(2200);
  let s = await status(); assert.ok(s.geminiSeconds >= 2 && s.geminiSeconds <= 4, 'doba běhu ' + s.geminiSeconds);
  await page.evaluate(() => tell({ type: 'DABING_GEMINI_STATUS', kind: 'reconnecting', text: 'x', model: 'g4' }));
  await page.evaluate(() => tell({ type: 'DABING_GEMINI_STATUS', kind: 'ready', text: 'ok', model: 'g4' }));
  assert.ok((await status()).geminiSeconds >= 2, 'obnova spojení počítání nevynuluje');
  assert.equal((await page.evaluate(() => ask({ type: 'DABING_TOGGLE' }))).active, false);
  assert.equal((await status()).geminiSeconds, 0, 'po zastavení nic neběží');
  assert.deepEqual(errors, []); await page.close();
  console.log('PASS B: doba placené relace se měří od „připraven“, obnova ji nevynuluje, po zastavení je 0');
}

/* ---------- D. Utlumení řeči na skutečném zvuku (Edge, OfflineAudioContext) ----------
 * „Řeč“ = 1 kHz uprostřed (L = R). Stereo „hudba“ = 600 Hz jen vlevo a 7 kHz jen vpravo, „basa“ = 80 Hz uprostřed.
 * Měří se síla jednotlivých tónů na výstupu po rozhodnutí stereo / mono (Goertzel). */
async function partD(browser) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent('<title>utlumení</title>'); await page.addScriptTag({ content: src('voice-cut.js') });
  const result = await page.evaluate(async () => {
    const RATE = 48000, LEN = 4 * RATE;
    function tone(f, i) { return Math.sin(2 * Math.PI * f * i / RATE); }
    function power(data, f, from, to) {
      const k = 2 * Math.cos(2 * Math.PI * f / RATE); let s1 = 0, s2 = 0;
      for (let i = from; i < to; i++) { const s0 = data[i] + k * s1 - s2; s2 = s1; s1 = s0; }
      return Math.sqrt(s1 * s1 + s2 * s2 - k * s1 * s2) / ((to - from) / 2);
    }
    async function run(stereoInput, on) {
      const ctx = new OfflineAudioContext(2, LEN, RATE);
      const buffer = ctx.createBuffer(2, LEN, RATE), L = buffer.getChannelData(0), R = buffer.getChannelData(1);
      for (let i = 0; i < LEN; i++) {
        const center = 0.3 * tone(1000, i) + 0.2 * tone(80, i);
        L[i] = center + (stereoInput ? 0.2 * tone(600, i) : 0.2 * tone(7000, i));
        R[i] = center + (stereoInput ? 0.2 * tone(7000, i) : 0.2 * tone(7000, i));
      }
      const src = ctx.createBufferSource(); src.buffer = buffer;
      const methods = [], cut = VoiceCut.create(ctx, src, on, m => methods.push(m));
      cut.output.connect(ctx.destination);
      for (const t of [0.5, 1, 1.5, 2]) ctx.suspend(t).then(() => { cut.check(); ctx.resume(); });
      src.start();
      const out = await ctx.startRendering(); cut.dispose();
      const from = Math.round(2.5 * RATE), to = Math.round(3.5 * RATE), ch = [out.getChannelData(0), out.getChannelData(1)];
      const level = f => Math.max(...ch.map(d => power(d, f, from, to)));
      return { method: cut.method, methods, speech: level(1000), bass: level(80), left: level(600), right: level(7000) };
    }
    return { stereoOff: await run(true, false), stereoOn: await run(true, true), monoOn: await run(false, true) };
  });
  const db = (a, b) => 20 * Math.log10(a / b);
  const { stereoOff, stereoOn, monoOn } = result;
  console.log('    stereo vypnuto:', JSON.stringify(stereoOff)); console.log('    stereo zapnuto:', JSON.stringify(stereoOn)); console.log('    mono zapnuto:', JSON.stringify(monoOn));
  near(stereoOff.speech, 0.3, 'vypnuto = originál beze změny');
  assert.equal(stereoOn.method, 'stereo'); assert.deepEqual(stereoOn.methods, ['stereo'], 'oznámí se jednou');
  assert.ok(db(stereoOn.speech, stereoOff.speech) < -40, 'stereo: řeč uprostřed zmizí (' + db(stereoOn.speech, stereoOff.speech).toFixed(1) + ' dB)');
  assert.ok(stereoOn.left > 0.08 && stereoOn.right > 0.08, 'stereo: hudba ze stran zůstane');
  assert.ok(db(stereoOn.bass, stereoOff.bass) > -6, 'stereo: basa zůstane (' + db(stereoOn.bass, stereoOff.bass).toFixed(1) + ' dB)');
  assert.equal(monoOn.method, 'mono'); assert.deepEqual(monoOn.methods, ['mono']);
  assert.ok(db(monoOn.speech, 0.3) < -20, 'mono: pásmo řeči ztlumené (' + db(monoOn.speech, 0.3).toFixed(1) + ' dB)');
  assert.ok(db(monoOn.bass, 0.2) > -3 && db(monoOn.right, 0.2) > -3, 'mono: basy a výšky zůstanou');
  assert.deepEqual(errors, []); await page.close();
  console.log('PASS D: skutečný zvuk – stereo: řeč uprostřed zmizí, strany a basa zůstanou; mono: pásmo řeči ztlumené, basy a výšky zůstanou');
}

/* ---------- E. Přeložené titulky na stránce YouTube (Edge, napodobené chrome.*) ---------- */
async function partE(browser) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route('https://www.youtube.com/**', r => r.fulfill({ contentType: 'text/html', body: '<title>Test - YouTube</title><style>.html5-video-player{position:relative;width:1000px;height:560px;background:#000}</style><div class="html5-video-player"><video></video><div class="ytp-right-controls"><button class="ytp-subtitles-button"></button></div></div>' }));
  await page.addInitScript(() => {
    window.store = { geminiKey: 'fake', ttsEngine: 'gemini' }; window.storageHandlers = []; window.messageHandlers = [];
    const change = delta => { const c = {}; for (const [k, v] of Object.entries(delta)) { c[k] = { oldValue: store[k], newValue: v }; store[k] = v; } storageHandlers.forEach(f => f(c, 'sync')); };
    window.change = change;
    window.chrome = { storage: { onChanged: { addListener: f => storageHandlers.push(f) }, sync: { set: d => { change(d); return Promise.resolve(); }, get: (d, cb) => { const v = { ...d, ...store }; if (cb) cb(v); return Promise.resolve(v); } } },
      runtime: { getURL: () => 'data:text/javascript,', onMessage: { addListener: f => messageHandlers.push(f) }, sendMessage: (m, cb) => { const r = Promise.resolve({ ok: true }); if (cb) r.then(cb); return r; } } };
    window.ask = msg => new Promise(resolve => messageHandlers.forEach(f => f(msg, {}, resolve)));
    window.tell = msg => messageHandlers.forEach(f => f(msg, {}, () => {}));
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], speak() {}, cancel() {}, pause() {}, resume() {} } });
  });
  await page.goto('https://www.youtube.com/watch?v=test1234567');
  await page.addStyleTag({ content: src('content.css') });
  await page.addScriptTag({ content: src('full-video.js') }); await page.addScriptTag({ content: src('content.js') });
  // Tlačítko T stojí hned za tlačítkem DAB a svítí (titulky jsou výchozí zapnuté).
  await page.waitForSelector('#dabing-cz-subsbtn');
  assert.equal(await page.evaluate(() => document.getElementById('dabing-cz-btn').nextElementSibling.id), 'dabing-cz-subsbtn');
  assert.equal(await page.getAttribute('#dabing-cz-subsbtn', 'aria-pressed'), 'true');
  assert.equal((await page.evaluate(() => ask({ type: 'DABING_TOGGLE' }))).active, true);
  const say = text => page.evaluate(t => tell({ type: 'DABING_GEMINI_STATUS', kind: 'transcript', text: t, model: 'g4' }), text);
  const look = () => page.evaluate(() => { const el = document.getElementById('dabing-cz-subs'); if (!el) return null; const c = getComputedStyle(el); return { size: parseFloat(c.fontSize), bottom: el.style.bottom, bg: c.backgroundColor, color: c.color, text: el.textContent }; });
  await say('Dobrý den, vítejte. ');
  let l = await look(); assert.ok(l && /vítejte/.test(l.text), 'titulek je vidět');
  assert.equal(l.size, 27, 'střední = 2,7 % šířky přehrávače'); assert.equal(l.bottom, '78px'); assert.equal(l.color, 'rgb(255, 235, 0)'); assert.equal(l.bg, 'rgba(0, 0, 0, 0.25)');
  await page.evaluate(() => change({ subSize: 'xl', subPosition: 'high', subBackground: 'dark', subColor: 'white' }));
  l = await look(); assert.equal(l.size, 41, 'největší = 1,5×'); assert.equal(l.bottom, '22%'); assert.equal(l.color, 'rgb(255, 255, 255)'); assert.equal(l.bg, 'rgba(0, 0, 0, 0.75)');
  await page.screenshot({ path: path.join(__dirname, 'ui-0.27.0-titulky.png') });
  await page.evaluate(() => change({ subSize: 's', subBackground: 'none' }));
  l = await look(); assert.equal(l.size, 22, 'malé = 0,8×'); assert.equal(l.bg, 'rgba(0, 0, 0, 0)');
  // Tlačítko T titulky vypne (zmizí hned) a zase zapne.
  await page.click('#dabing-cz-subsbtn');
  assert.equal(await page.evaluate(() => store.geminiSubs), false); assert.equal(await look(), null, 'vypnutí smaže zobrazený titulek');
  assert.equal(await page.getAttribute('#dabing-cz-subsbtn', 'aria-pressed'), 'false');
  await say('Tohle se nemá ukázat. '); assert.equal(await look(), null);
  await page.click('#dabing-cz-subsbtn'); await say('Zase jsou vidět. ');
  assert.ok(/Zase jsou vidět/.test((await look()).text));
  // Jiný režim než Gemini: tlačítko T zmizí.
  assert.equal((await page.evaluate(() => ask({ type: 'DABING_TOGGLE' }))).active, false);
  await page.evaluate(() => change({ ttsEngine: 'builtin' }));
  assert.equal(await page.isVisible('#dabing-cz-subsbtn'), false, 'mimo Gemini je T skryté');
  assert.deepEqual(errors, []); await page.close();
  console.log('PASS E: titulky – velikost, poloha, pozadí a barva se mění hned; tlačítko T za DAB je vypne i zapne; mimo Gemini se skryje');
}

/* ---------- C. Skutečné rozšíření v Edge ---------- */
async function partC() {
  const profile = fs.mkdtempSync(path.join(profileRoot, 'profil-'));
  const context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1200, height: 1000 },
    ignoreDefaultArgs: ['--disable-extensions'], args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension] });
  const exceptions = [];
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
    const base = worker.url().replace('src/background.js', '');
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), '0.27.0');
    const stored = key => worker.evaluate(k => chrome.storage.sync.get(k).then(v => v[k]), key);

    const popup = await context.newPage(); popup.on('pageerror', e => exceptions.push('okno: ' + e.message));
    await popup.setViewportSize({ width: 493, height: 600 }); await popup.goto(base + 'src/popup.html');
    await popup.waitForFunction(() => document.getElementById('versionLabel').textContent === 'v0.27.0');
    await popup.waitForFunction(() => !document.getElementById('gainRow').hidden && document.getElementById('gainValue').textContent === '0 dB');
    await popup.click('#gainUp'); await popup.click('#gainUp');
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '+6 dB');
    assert.equal(await stored('geminiGain'), 6, 'hlasitost je ve skutečném úložišti');
    for (let i = 0; i < 4; i++) await popup.click('#gainUp', { force: true });
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '+12 dB' && document.getElementById('gainUp').disabled);
    assert.equal(await stored('geminiGain'), 12, 'nad +12 dB nejde');
    assert.deepEqual(await popup.evaluate(() => [price(0), price(30), price(90), price(600)]), ['', ' · asi 1 Kč', ' · asi 2 Kč', ' · asi 10 Kč']);
    // Původní zvuk: výchozí „vypnuto“, kroky po 5 %, nejvýš 50 %.
    await popup.waitForFunction(() => !document.getElementById('origRow').hidden && document.getElementById('origValue').textContent === 'vypnuto' && document.getElementById('origDown').disabled);
    for (let i = 0; i < 4; i++) await popup.click('#origUp');
    await popup.waitForFunction(() => document.getElementById('origValue').textContent === '20 %');
    assert.equal(await stored('geminiOriginal'), 20, 'původní zvuk je ve skutečném úložišti');
    await popup.waitForFunction(() => !document.getElementById('vcutRow').hidden && !document.getElementById('gvcut').checked);
    await popup.click('label[for="gvcut"]');
    assert.equal(await stored('geminiVoiceCut'), true, 'utlumení řeči je ve skutečném úložišti');
    // Titulky v okně: přepínač a velikost.
    await popup.waitForFunction(() => !document.getElementById('subsBlock').hidden && document.getElementById('gsubs').checked && document.querySelector('#subSegments button.on')?.dataset.size === 'm');
    await popup.getByRole('radio', { name: 'Velké' }).click();
    await popup.waitForFunction(() => document.querySelector('#subSegments button.on')?.dataset.size === 'l');
    assert.equal(await stored('subSize'), 'l', 'velikost titulků je ve skutečném úložišti');
    await popup.screenshot({ path: path.join(__dirname, 'ui-0.27.0-popup.png') });
    await popup.click('label[for="gsubs"]');
    assert.equal(await stored('geminiSubs'), false);
    await popup.waitForFunction(() => [...document.querySelectorAll('#subSegments button')].every(b => b.disabled));
    await popup.click('label[for="gsubs"]'); assert.equal(await stored('geminiSubs'), true);

    // Pozadí předá změnu hlasitosti offscreenu. Kopie offscreen.html v kartě dostane stejnou zprávu jako skutečný offscreen.
    await worker.evaluate(() => ensureOffscreen());
    const listener = await context.newPage(); listener.on('pageerror', e => exceptions.push('offscreen: ' + e.message));
    await listener.goto(base + 'src/offscreen.html'); await listener.waitForFunction(() => typeof setListenGain === 'function');
    await popup.click('#gainDown');
    await listener.waitForFunction(() => gainDbG === 9, null, { timeout: 5000 });
    await popup.click('#origUp');
    await listener.waitForFunction(() => origPctG === 25, null, { timeout: 5000 });
    await popup.click('label[for="gvcut"]');
    await listener.waitForFunction(() => voiceCutG === false, null, { timeout: 5000 });
    await popup.click('label[for="gvcut"]');
    await listener.waitForFunction(() => voiceCutG === true, null, { timeout: 5000 });

    const settings = await context.newPage(); settings.on('pageerror', e => exceptions.push('nastavení: ' + e.message));
    await settings.goto(base + 'src/settings.html');
    await settings.waitForFunction(() => document.getElementById('ggainVal').textContent === '+9 dB' && document.getElementById('gorigVal').textContent === '25 %');
    await settings.locator('#gorig').fill('50');
    await popup.waitForFunction(() => document.getElementById('origValue').textContent === '50 %' && document.getElementById('origUp').disabled);
    assert.equal(await settings.locator('#gvcut').isChecked(), true, 'nastavení ukazuje utlumení z okna');
    assert.equal(await settings.locator('#subsize').inputValue(), 'l', 'nastavení ukazuje velikost z okna');
    await settings.locator('#subsize').selectOption('xl');
    await popup.waitForFunction(() => document.querySelector('#subSegments button.on')?.dataset.size === 'xl');
    for (const [id, value, key] of [['#subpos', 'high', 'subPosition'], ['#subbg', 'dark', 'subBackground'], ['#subcolor', 'white', 'subColor']]) {
      await settings.locator(id).selectOption(value); assert.equal(await stored(key), value, key + ' se uloží');
    }
    const sizes = await settings.evaluate(() => ['label[for="subsize"]', '.switch-row', '.field small', '#subsize', '.settings-card h2'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)));
    assert.deepEqual(sizes, [15, 15, 14, 15, 19], 'větší písmo v Nastavení');
    await settings.locator('#gorig').fill('0');
    await popup.waitForFunction(() => document.getElementById('vcutRow').hidden, null, { timeout: 5000 });
    await settings.locator('#gorig').fill('30');
    await popup.waitForFunction(() => !document.getElementById('vcutRow').hidden, null, { timeout: 5000 });
    assert.equal(await settings.locator('#grecorig').isChecked(), false, 'nahrávání originálu je výchozí vypnuté');
    await settings.locator('label[for="grecorig"]').click();
    assert.equal(await stored('geminiRecordOriginal'), true);
    assert.equal(await settings.locator('#gvoice option').count(), 31, 'Napodobit + Mužský + Ženský + 28 dalších');
    assert.equal(await settings.locator('#gvoiceMore option[value="Puck"]').textContent(), 'Puck · muž — svižný');
    await settings.locator('#gvoice').selectOption('Puck');
    assert.equal(await stored('geminiVoice'), 'Puck');
    await popup.waitForFunction(() => !document.querySelector('#voiceSegments button.on') && /Puck · muž — svižný/.test(document.getElementById('voiceHint').textContent));
    await settings.locator('#ggain').fill('-12');
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '−12 dB');
    await settings.screenshot({ path: path.join(__dirname, 'ui-0.27.0-nastaveni.png'), fullPage: true });
    await popup.getByRole('radio', { name: 'Ženský' }).click();
    await settings.waitForFunction(() => document.getElementById('gvoice').value === 'female');
    // Jiný režim než Gemini: řádek hlasitosti Gemini zmizí.
    await settings.locator('#engine').selectOption('builtin');
    await popup.waitForFunction(() => document.getElementById('gainRow').hidden && document.getElementById('origRow').hidden && document.getElementById('subsBlock').hidden);
    assert.deepEqual(await worker.evaluate(() => chrome.storage.sync.get({ recordDubbing: false, geminiModel: 'g4', geminiVoice: 'auto', geminiGain: 0, geminiOriginal: 0, geminiRecordOriginal: false, geminiVoiceCut: false })),
      { recordDubbing: false, geminiModel: 'g4', geminiVoice: 'female', geminiGain: -12, geminiOriginal: 30, geminiRecordOriginal: true, geminiVoiceCut: true }, 'pozadí čte totéž, co pošle při spuštění');
    assert.deepEqual(exceptions, []);
    console.log('PASS C: balíček 0.27.0 jako rozšíření v Edge: hlasitost dabingu, původní zvuk, utlumení řeči a titulky se ukládají a pozadí je předává, písmo Nastavení 14–19 px, 31 voleb hlasu, okna se navzájem aktualizují');
  } finally { await context.close(); }
}

(async () => {
  await partA();
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try { await partB(browser); await partD(browser); await partE(browser); } finally { await browser.close(); }
  await partC();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
