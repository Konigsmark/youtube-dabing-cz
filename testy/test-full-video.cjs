const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const c=vm.createContext({setTimeout,clearTimeout,setInterval,clearInterval});
vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/full-video.js','utf8')+'\nglobalThis.Controller=FullVideoDubbing;',c);
function harness(duration=60){
 const events=new Map(),calls=[];let played=0,currentActive=false;
 const video={duration,currentTime:12,playbackRate:1.5,loop:true,muted:true,volume:0.3,seeking:false,pause(){calls.push('pause')},async play(){played++;calls.push('play')},addEventListener(t,f){events.set(t,f)},removeEventListener(t){events.delete(t)}};
 let ctrl=new c.Controller({video:()=>video,id:()=> 'test',title:()=> 'The original title',ad:()=>false,settings:async()=>({geminiKey:'fake',targetLang:'cs'}),show(){},active(v){currentActive=v},async send(m){calls.push(m.type);return {ok:true}}});
 return {ctrl,video,calls,events,get played(){return played},get active(){return currentActive}};
}
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let h=harness();const started=h.ctrl.start();await tick();
 assert.equal(h.video.currentTime,0);assert.equal(h.played,0,'must not play before setup complete');assert.equal(h.calls.includes('GEMINI_ARM_RECORDING'),false);
 h.ctrl.signal('ready','');await started;
 assert.equal(h.played,1);assert.equal(h.active,true);assert(h.calls.indexOf('GEMINI_ARM_RECORDING')<h.calls.indexOf('play'));
 assert.equal(h.video.playbackRate,1);assert.equal(h.video.loop,false);
 h.events.get('ended')();await tick();
 assert(h.calls.includes('GEMINI_FINISH_FULL'));assert.equal(h.ctrl.status().running,false);assert.equal(h.video.playbackRate,1.5);assert.equal(h.video.muted,true);assert.match(h.ctrl.text,/Hotovo/);
 h=harness();const failed=h.ctrl.start();await tick();h.ctrl.signal('err','Bad key');await assert.rejects(failed,/Bad key/);assert.equal(h.played,0);assert(h.calls.includes('GEMINI_STOP'));assert.equal(h.ctrl.run,null);
 h=harness(7200);const long=h.ctrl.start();await tick();h.ctrl.signal('ready');await long;assert.equal(h.played,1,'two-hour video is accepted');h.ctrl.signal('reconnecting');assert.equal(h.ctrl.run.phase,'reconnecting');h.ctrl.signal('ready');assert.equal(h.ctrl.run.phase,'playing');assert.equal(h.played,2,'resumes after reconnect');await h.ctrl.cancel();
 h=harness();const cancelled=h.ctrl.start();await tick();await h.ctrl.cancel();await assert.rejects(cancelled);assert.equal(h.played,0);assert.equal(h.ctrl.run,null);
 h=harness();const seek=h.ctrl.start();await tick();h.ctrl.signal('ready');await seek;h.events.get('seeking')();await tick();assert.equal(h.ctrl.run,null);assert.match(h.ctrl.text,/pouze přehraná část/);
 console.log('PASS: waits for readiness, arms recording before play, seeks to zero, end finalization, restoration, failure, cancellation, duration guard, seek interruption');
})().catch(e=>{console.error(e);process.exitCode=1});
