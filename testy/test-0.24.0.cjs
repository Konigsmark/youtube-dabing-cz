/* 0.24.0: hlasitost dabingu Gemini (− / +, zesílení s omezovačem), 30 hlasů Gemini 4, odhad ceny.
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
      createBuffer() { return { copyToChannel() {}, duration: 0.1 }; }
      createBufferSource() { const n = new Node('buffer'); n.start = () => {}; return n; }
    }
    const context = vm.createContext({
      chrome: { runtime: { onMessage: { addListener(f) { box.listeners.push(f); } }, sendMessage(m) { box.reports.push(m); }, getURL: x => x } },
      navigator: { mediaDevices: { async getUserMedia() { return { getTracks: () => [{ stop() {} }] }; } } },
      DubRecording: { configure() {}, async finish() {}, startSubtitles() {}, caption() {}, async begin(ctx, gain) { box.recordedFrom = gain; } },
      AudioContext: Ctx, AudioWorkletNode: class extends Node { constructor() { super('worklet'); this.port = {}; } },
      WebSocket: class { constructor() { box.ws = this; } send(v) { box.sent.push(JSON.parse(v)); } close() {} },
      setTimeout, clearTimeout, Blob, btoa: v => Buffer.from(v, 'binary').toString('base64'), atob: v => Buffer.from(v, 'base64').toString('binary'),
    });
    vm.runInContext(src('gemini-voices.js') + '\n' + src('offscreen.js') + '\nWebSocket.OPEN=1;', context);
    box.run = text => vm.runInContext(text, context);
    box.message = msg => new Promise(done => { const resolve = v => done(v === undefined ? v : JSON.parse(JSON.stringify(v))); const r = box.listeners[0]({ target: 'offscreen', ...msg }, {}, resolve); if (r !== true && msg.type !== 'GEMINI_OFFSCREEN_GAIN') resolve(undefined); });
    box.setup = () => { box.ws.onopen(); return box.sent[box.sent.length - 1].setup; };
    return box;
  }
  const start = (box, opts) => box.message({ type: 'GEMINI_OFFSCREEN_START', streamId: 's', apiKey: 'fake-key', lang: 'cs', model: 'g4', voice: 'auto', ...opts });

  // 1. Hlas ze seznamu jde do nastavení relace Gemini 4; Gemini 3.5 ho nedostane.
  let t = fresh(); assert.deepEqual(await start(t, { voice: 'Puck' }), { ok: true });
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
  console.log('PASS A: 30 hlasů, hlas ze seznamu jde do Gemini 4, hlasitost poslechu s omezovačem, nahrávka beze změny');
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

/* ---------- C. Skutečné rozšíření v Edge ---------- */
async function partC() {
  const profile = fs.mkdtempSync(path.join(profileRoot, 'profil-'));
  const context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1200, height: 1000 },
    ignoreDefaultArgs: ['--disable-extensions'], args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension] });
  const exceptions = [];
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
    const base = worker.url().replace('src/background.js', '');
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), '0.24.0');
    const stored = key => worker.evaluate(k => chrome.storage.sync.get(k).then(v => v[k]), key);

    const popup = await context.newPage(); popup.on('pageerror', e => exceptions.push('okno: ' + e.message));
    await popup.setViewportSize({ width: 440, height: 640 }); await popup.goto(base + 'src/popup.html');
    await popup.waitForFunction(() => document.getElementById('versionLabel').textContent === 'v0.24.0');
    await popup.waitForFunction(() => !document.getElementById('gainRow').hidden && document.getElementById('gainValue').textContent === '0 dB');
    await popup.click('#gainUp'); await popup.click('#gainUp');
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '+6 dB');
    assert.equal(await stored('geminiGain'), 6, 'hlasitost je ve skutečném úložišti');
    for (let i = 0; i < 4; i++) await popup.click('#gainUp', { force: true });
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '+12 dB' && document.getElementById('gainUp').disabled);
    assert.equal(await stored('geminiGain'), 12, 'nad +12 dB nejde');
    assert.deepEqual(await popup.evaluate(() => [price(0), price(30), price(90), price(600)]), ['', ' · asi 1 Kč', ' · asi 2 Kč', ' · asi 10 Kč']);
    await popup.screenshot({ path: path.join(__dirname, 'ui-0.24.0-popup.png') });

    // Pozadí předá změnu hlasitosti offscreenu. Kopie offscreen.html v kartě dostane stejnou zprávu jako skutečný offscreen.
    await worker.evaluate(() => ensureOffscreen());
    const listener = await context.newPage(); listener.on('pageerror', e => exceptions.push('offscreen: ' + e.message));
    await listener.goto(base + 'src/offscreen.html'); await listener.waitForFunction(() => typeof setListenGain === 'function');
    await popup.click('#gainDown');
    await listener.waitForFunction(() => gainDbG === 9, null, { timeout: 5000 });

    const settings = await context.newPage(); settings.on('pageerror', e => exceptions.push('nastavení: ' + e.message));
    await settings.goto(base + 'src/settings.html');
    await settings.waitForFunction(() => document.getElementById('ggainVal').textContent === '+9 dB');
    assert.equal(await settings.locator('#gvoice option').count(), 31, 'Napodobit + Mužský + Ženský + 28 dalších');
    assert.equal(await settings.locator('#gvoiceMore option[value="Puck"]').textContent(), 'Puck · muž — svižný');
    await settings.locator('#gvoice').selectOption('Puck');
    assert.equal(await stored('geminiVoice'), 'Puck');
    await popup.waitForFunction(() => !document.querySelector('#voiceSegments button.on') && /Puck · muž — svižný/.test(document.getElementById('voiceHint').textContent));
    await settings.locator('#ggain').fill('-12');
    await popup.waitForFunction(() => document.getElementById('gainValue').textContent === '−12 dB');
    await settings.screenshot({ path: path.join(__dirname, 'ui-0.24.0-nastaveni-hlas.png'), fullPage: true });
    await popup.getByRole('radio', { name: 'Ženský' }).click();
    await settings.waitForFunction(() => document.getElementById('gvoice').value === 'female');
    // Jiný režim než Gemini: řádek hlasitosti Gemini zmizí.
    await settings.locator('#engine').selectOption('builtin');
    await popup.waitForFunction(() => document.getElementById('gainRow').hidden);
    assert.deepEqual(await worker.evaluate(() => chrome.storage.sync.get({ recordDubbing: false, geminiModel: 'g4', geminiVoice: 'auto', geminiGain: 0 })),
      { recordDubbing: false, geminiModel: 'g4', geminiVoice: 'female', geminiGain: -12 }, 'pozadí čte totéž, co pošle při spuštění');
    assert.deepEqual(exceptions, []);
    console.log('PASS C: balíček 0.24.0 jako rozšíření v Edge: − / + ukládá a pozadí předává hlasitost, 31 voleb hlasu, okna se navzájem aktualizují');
  } finally { await context.close(); }
}

(async () => {
  await partA();
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try { await partB(browser); } finally { await browser.close(); }
  await partC();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
