/* 0.23.0: nastavení relace pro Gemini 4, volba hlasu, záloha na 3.5 a navázání relace. Bez sítě a bez API. */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname + '/../src/offscreen.js', 'utf8');

function fresh() {
  const box = { sent: [], reports: [], sockets: [] };
  const context = vm.createContext({
    chrome: { runtime: { onMessage: { addListener() {} }, sendMessage(m) { box.reports.push(m); }, getURL: x => x } },
    navigator: { mediaDevices: { async getUserMedia() { return { getTracks: () => [{ stop() {} }] }; } } },
    DubRecording: { configure() {}, async finish() {}, startSubtitles() {}, caption() {} },
    AudioContext: class { async resume() {} async close() {} },
    WebSocket: class { constructor() { box.sockets.push(this); } send(v) { box.sent.push(JSON.parse(v)); } close() {} },
    setTimeout, clearTimeout, Blob, btoa: v => Buffer.from(v, 'binary').toString('base64'), atob: v => Buffer.from(v, 'base64').toString('binary'),
  });
  vm.runInContext(code + '\nWebSocket.OPEN=1;', context);
  box.run = text => vm.runInContext(text, context);
  // Spustí relaci bez zachytávání zvuku: jen proměnné, které jinak nastaví start().
  box.begin = (model, voice) => { box.run(`apiKeyG="fake-key"; langG="cs"; modelG=${JSON.stringify(model)}; voiceG=VOICES[${JSON.stringify(voice)}]||""; voiceDropped=false; sessionOptions=true; resumeHandle=null; capturing=true; reconnecting=false; ready=false; connectWS(); ws.onopen();`); return box.last(); };
  box.last = () => box.sent[box.sent.length - 1];
  // Po odmítnutí se nové spojení otevírá za 300 ms; test ho otevře hned.
  box.reopen = () => { box.run('clearTimeout(reconnectTimer); reconnectTimer=null; reconnecting=false; connectWS(); ws.onopen();'); return box.last(); };
  box.notes = () => box.reports.filter(r => r.kind === 'info').map(r => r.text);
  box.errors = () => box.reports.filter(r => r.kind === 'err').map(r => r.text);
  return box;
}
const settle = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  // 1. Gemini 4, napodobení mluvčího: žádný speechConfig, přepis i volby relace zůstávají.
  let t = fresh(), s = t.begin('g4', 'auto').setup;
  assert.equal(s.model, 'models/gemini-4-live-translate');
  assert.equal(s.generationConfig.speechConfig, undefined);
  assert.deepEqual(s.generationConfig.translationConfig, { targetLanguageCode: 'cs', echoTargetLanguage: false });
  assert.deepEqual(s.generationConfig.responseModalities, ['AUDIO']);
  assert.ok(s.outputAudioTranscription && s.contextWindowCompression.slidingWindow && s.sessionResumption);

  // 2. Pevné hlasy rychlé volby.
  t = fresh();
  assert.equal(t.begin('g4', 'male').setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Charon');
  t = fresh();
  assert.equal(t.begin('g4', 'female').setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Kore');

  // 3. Gemini 3.5 pevný hlas nedostane.
  t = fresh(); s = t.begin('g35', 'male').setup;
  assert.equal(s.model, 'models/gemini-3.5-live-translate-preview');
  assert.equal(s.generationConfig.speechConfig, undefined);

  // 4. Gemini 4 pro klíč neexistuje → rovnou 3.5 s plným nastavením, bez hlasu, s oznámením.
  t = fresh(); t.begin('g4', 'male');
  t.run('ws.onclose({code:1008,reason:"models/gemini-4-live-translate is not found for API version v1beta, or is not supported for bidiGenerateContent"})');
  s = t.reopen().setup;
  assert.equal(s.model, 'models/gemini-3.5-live-translate-preview');
  assert.equal(s.generationConfig.speechConfig, undefined);
  assert.ok(s.sessionResumption && s.contextWindowCompression);
  assert.ok(t.notes().some(n => /Pokračuji s Gemini Live Translate 3\.5/.test(n)));
  assert.equal(t.errors().length, 0);
  assert.equal(t.run('capturing'), true);
  // … a hlášení stavu nese skutečný model.
  await t.run('ws.onmessage({data:JSON.stringify({setupComplete:{}})})');
  const ready = t.reports.filter(r => r.kind === 'ready').pop();
  assert.equal(ready.model, 'g35'); assert.match(ready.text, /Gemini Live Translate 3\.5 připraven/);

  // 5. Google odmítne jen hlas → stejný model bez hlasu.
  t = fresh(); t.begin('g4', 'female');
  await t.run('ws.onmessage({data:JSON.stringify({error:{code:400,message:"Unsupported voice name for this model"}})})');
  s = t.reopen().setup;
  assert.equal(s.model, 'models/gemini-4-live-translate');
  assert.equal(s.generationConfig.speechConfig, undefined);
  assert.ok(t.notes().some(n => /Hlas „Kore“ Google odmítl/.test(n)));

  // 6. Odmítnutí bez udání důvodu: volby relace → hlas → Gemini 3.5 → volby relace → chyba. Každý krok jednou.
  t = fresh(); t.begin('g4', 'male');
  const seen = [];
  for (let i = 0; i < 8 && t.run('capturing'); i++) {
    t.run('ws.onclose({code:1007,reason:""})');
    await settle();
    if (!t.run('capturing')) break;
    s = t.reopen().setup;
    seen.push((s.model.includes('gemini-4') ? 'g4' : 'g35') + (s.generationConfig.speechConfig ? '+hlas' : '') + (s.sessionResumption ? '+volby' : ''));
  }
  assert.deepEqual(seen, ['g4+hlas', 'g4', 'g35+volby', 'g35']);
  assert.equal(t.run('capturing'), false, 'po vyčerpání kroků se dabing zastaví');
  assert.equal(t.errors().length, 1);

  // 7. Neplatný klíč: žádné zkoušení dalších nastavení, klíč se nevypíše.
  t = fresh(); t.begin('g4', 'auto');
  t.run('ws.onclose({code:1008,reason:"API key not valid. key=fake-key"})');
  await settle();
  assert.equal(t.run('capturing'), false);
  assert.equal(t.sent.length, 1);
  assert.match(t.errors()[0], /Google odmítl klíč nebo účet/);
  assert.ok(!t.errors()[0].includes('fake-key'));

  // 8. Navázání po výpadku: nové spojení pošle uložený klíč relace; když ho Google odmítne, začne novou relaci.
  t = fresh(); t.begin('g4', 'auto');
  await t.run('ws.onmessage({data:JSON.stringify({setupComplete:{}})})');
  await t.run('ws.onmessage({data:JSON.stringify({sessionResumptionUpdate:{resumable:true,newHandle:"navazat-1"}})})');
  t.run('ws.onclose({code:1006,reason:""})');
  s = t.reopen().setup;
  assert.equal(s.sessionResumption.handle, 'navazat-1');
  assert.equal(s.model, 'models/gemini-4-live-translate');
  t.run('ws.onclose({code:1008,reason:"Session not found"})');
  s = t.reopen().setup;
  assert.deepEqual(s.sessionResumption, {});
  assert.equal(s.model, 'models/gemini-4-live-translate');
  assert.ok(t.notes().some(n => /začínám novou/.test(n)));

  // 9. Chyba uprostřed běžící relace se nezkouší obcházet (kromě dočasné chyby služby).
  t = fresh(); t.begin('g4', 'auto');
  await t.run('ws.onmessage({data:JSON.stringify({setupComplete:{}})})');
  await t.run('ws.onmessage({data:JSON.stringify({error:{code:503,message:"Service unavailable"}})})');
  assert.equal(t.run('capturing'), true); assert.equal(t.run('reconnecting'), true);
  t.reopen(); await t.run('ws.onmessage({data:JSON.stringify({setupComplete:{}})})');
  await t.run('ws.onmessage({data:JSON.stringify({error:{code:400,message:"Invalid argument"}})})');
  await settle();
  assert.equal(t.run('capturing'), false);
  await t.run('stop()');
  console.log('PASS: Gemini 4 setup, hlasy, záloha na 3.5, odmítnutý hlas, postupné odebírání, neplatný klíč, navázání relace, chyba za běhu');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
