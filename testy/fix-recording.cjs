const fs=require('fs');
let p='youtube-dabing-cz-0.16.0/src/offscreen.js';let s=fs.readFileSync(p,'utf8');s=s.replaceAll('if (typeof DubRecording !== "undefined") await DubRecording.finish();','if (typeof DubRecording !== "undefined") { try { await DubRecording.finish(); } catch (e) { report("err", "Uložení: " + e.message); } }');fs.writeFileSync(p,s);
