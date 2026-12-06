const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');let request;
const c=vm.createContext({AbortSignal,fetch:async(url,opt)=>{request={url,opt};return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({title:'Jak funguje vesmír?'})}]}}]})}}});
vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/video-title.js','utf8')+'\nglobalThis.titles=VideoTitle;',c);
(async()=>{
 const t=await c.titles.translate('How does the universe work?','cs','fake-key');assert.equal(t.name,'Jak funguje vesmír [cs]');assert.equal(t.originalTitle,'How does the universe work?');assert.equal(t.lang,'cs');
 const body=JSON.parse(request.opt.body);assert.equal(JSON.parse(body.contents[0].parts[0].text).targetLanguage,'cs');assert.equal(request.opt.headers['x-goog-api-key'],'fake-key');assert(!request.url.includes('fake-key'));
 assert.equal(c.titles.filename('../CON: <test> / název.','cs'),'.. CON test název [cs]');assert.equal(c.titles.filename('CON','cs'),'Video CON [cs]');assert.equal(c.titles.filename('Příliš žluťoučký kůň','sk'),'Příliš žluťoučký kůň [sk]');assert(c.titles.filename('a'.repeat(500),'cs').length<150);
 await assert.rejects(c.titles.translate('','cs','fake'),/název/);await assert.rejects(c.titles.translate('test','../../bad','fake'),/jazyk/);
 c.fetch=async()=>({ok:false,status:403});await assert.rejects(c.titles.translate('Test','de','secret-key'),/HTTP 403/);
 c.fetch=async()=>({ok:true,json:async()=>({candidates:[]})});await assert.rejects(c.titles.translate('Test','cs','fake'),/platný překlad/);
 console.log('PASS: title translation request, target language, shared translated filename, Windows safety, Unicode, missing title, HTTP failure and empty response');
})().catch(e=>{console.error(e);process.exitCode=1});
