const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code = fs.readFileSync(__dirname + '/youtube-dabing-cz-0.16.0/src/offscreen.js', 'utf8');
let listener, stopped = 0, sent;
const context = vm.createContext({
  chrome: { runtime: { onMessage: { addListener(fn) { listener = fn; } }, sendMessage() {}, getURL(x) { return x; } } },
  navigator: { mediaDevices: { async getUserMedia() { return { getTracks() { return [{ stop() { stopped++; } }]; } }; } } },
  DubRecording: {configure(){}, async finish(){}},
  AudioContext: class { async resume() {} async close() {} audioWorklet = { async addModule() { throw Error('worklet unavailable'); } }; },
  WebSocket: class { send(value) { sent = JSON.parse(value); } close() {} },
  setTimeout, clearTimeout, Blob, btoa: value => Buffer.from(value, "binary").toString("base64"),
});
vm.runInContext(code, context);
(async () => {
  listener({ target: 'offscreen', type: 'GEMINI_OFFSCREEN_START', streamId: 'fake', apiKey: 'fake' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stopped, 1, 'startup failure releases captured track');
  vm.runInContext('apiKeyG="fake"; connectWS(); ws.onopen();', context);
  assert.ok(sent.setup.outputAudioTranscription);
  assert.ok(sent.setup.contextWindowCompression.slidingWindow);assert.ok(sent.setup.sessionResumption);
  assert.equal(sent.setup.generationConfig.outputAudioTranscription, undefined);
  assert.equal(vm.runInContext('safeError("key=fake")', context), 'key=[skryto]');
  vm.runInContext('capturing=true; ws.onclose({code:1008,reason:"Invalid setup"});', context);
  assert.equal(vm.runInContext('capturing', context), false, 'invalid setup stops retries');
  await new Promise(resolve => setImmediate(resolve));
  vm.runInContext('captureStream={getTracks:()=>[{stop:()=>globalThis.released=true}]}; capturing=true; reconnectAttempts=6; scheduleReconnect();', context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.released, true, 'retry exhaustion releases track after recording finalization');
  await vm.runInContext('stop()', context);
  assert.equal(vm.runInContext('ws === null && captureStream === null && !capturing', context), true);
  vm.runInContext('draining=false; pendingRecording=true; ready=true; WebSocket.OPEN=1; ws={readyState:1,send:()=>globalThis.inputSent=true}; onCaptureChunk({pcm:new ArrayBuffer(4)});', context);
  assert.equal(context.inputSent, undefined, 'paused full-video startup must not send audio before recording arm');
  vm.runInContext('pendingRecording=false; onCaptureChunk({pcm:new ArrayBuffer(4)});', context);
  assert.equal(context.inputSent, true, 'normal input resumes after recording arm');
  await vm.runInContext('stop()', context);
  vm.runInContext('apiKeyG="fake"; capturing=true; ready=false; connectWS(); ws.onopen();',context);
  await vm.runInContext('ws.onmessage({data:JSON.stringify({sessionResumptionUpdate:{resumable:true,newHandle:"resume-test"}})})',context);
  vm.runInContext('scheduleReconnect(); clearTimeout(reconnectTimer); reconnectTimer=null; onCaptureChunk({pcm:new ArrayBuffer(4)}); reconnecting=false; connectWS(); ws.onopen();',context);
  assert.equal(sent.setup.sessionResumption.handle,'resume-test');
  assert.equal(vm.runInContext('inputBacklog.length',context),1);
  vm.runInContext('ws.readyState=1',context);
  await vm.runInContext('ws.onmessage({data:JSON.stringify({setupComplete:{}})})',context);
  assert.equal(vm.runInContext('inputBacklog.length',context),0);assert.ok(sent.realtimeInput.audio.data);
  await vm.runInContext('stop()',context);
  console.log('PASS: resumption handle and buffered reconnect input, startup input gate, startup cleanup, setup shape, retry cleanup, repeated stop');
})().catch(e => { console.error(e); process.exitCode = 1; });
