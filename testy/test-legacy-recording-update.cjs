const fs=require('fs');const p='test-recording.cjs';let s=fs.readFileSync(p,'utf8');s=s.replace(" console.log('PASS: SRT persists", ` records.set('last',{name:'starsi-nahravka',mp4:new Blob(['legacy-mp4'],{type:'video/mp4'}),mp3:new Blob(['legacy-mp3'],{type:'audio/mpeg'}),createdAt:Date.now()+10});
 assert.equal((await ask({type:'RECORD_STATUS'})).mp4,true);assert.equal((await ask({type:'RECORD_DOWNLOAD',format:'mp4'})).ok,true,'legacy IndexedDB video remains downloadable');
 console.log('PASS: legacy download compatibility, SRT persists`);fs.writeFileSync(p,s);
