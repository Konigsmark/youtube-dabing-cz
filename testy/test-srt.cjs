const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const c=vm.createContext({});vm.runInContext(fs.readFileSync('youtube-dabing-cz-0.16.0/src/srt.js','utf8')+'\nglobalThis.SRT=SrtTimeline;',c);const SRT=c.SRT;
assert.equal(SRT.timestamp(3600123),'01:00:00,123');assert.equal(SRT.timestamp(-5),'00:00:00,000');assert.equal(new SRT().toSrt(3),'');
let t=new SRT(10);t.push({text:'Příliš ',now:11,audioStart:11.12,audioEnd:11.6});t.push({text:'žluťoučký kůň.',now:11.5,audioStart:11.6,audioEnd:12.6});
let s=t.toSrt(4);assert.equal(s,'1\r\n00:00:01,120 --> 00:00:02,600\r\nPříliš žluťoučký kůň.\r\n\r\n');
t.push({text:'Druhá věta.',now:13,audioStart:13,audioEnd:14});s=t.toSrt(3.5);assert.match(s,/2\r\n00:00:03,000 --> 00:00:03,500/);
assert(!s.includes('undefined'));assert(!s.includes('NaN'));assert.equal(t.toSrt(3.5),s,'snapshot is non-mutating');
t=new SRT();t.push({text:'Začátek <test> & další.',now:1});t.push({now:1.2,audioStart:1.3,audioEnd:2.1});assert.match(t.toSrt(3),/00:00:01,300 --> 00:00:02,100/);assert.match(t.toSrt(3),/&lt;test&gt; &amp;/);
t=new SRT();t.push({text:'Dlouhá věta s českými znaky a slovy, která se musí vejít do maximálně dvou krátkých řádků každého titulku a nesmí přetékat mimo obraz.',now:0,audioStart:0,audioEnd:8});
s=t.toSrt(8);const cues=s.trim().split(/\r\n\r\n/);assert(cues.length>1);let end=0;
const ms=str=>{const [h,m,sec,milli]=str.split(/[:,]/).map(Number);return ((h*60+m)*60+sec)*1000+milli};
for(let i=0;i<cues.length;i++){const lines=cues[i].split('\r\n');assert.equal(+lines[0],i+1);assert(lines.length<=4);for(const l of lines.slice(2))assert(l.length<=42);const[start,stop]=lines[1].split(' --> ').map(ms);assert(start>=end&&stop>start);end=stop;}
assert.equal(end,8000);fs.writeFileSync('test-preklad.srt',s);
console.log('PASS: UTF-8 text, SRT timestamps, fragments, delayed audio, origin, clipping, monotonic cues, escaping, two-line wrapping, empty output');

const md=new SRT();md.push({text:'První překlad. ',now:1});md.push({text:'Druhá věta i bez časového prostoru.',now:100});
assert(!md.toSrt(2).includes('Druhá'));const markdown=md.toMarkdown('Přeložený název [test]','cs');
assert(markdown.includes('Druhá věta i bez časového prostoru.'));assert(!markdown.includes('-->'));assert(markdown.startsWith('# Přeložený název'));assert(markdown.includes('**Jazyk:** cs'));
assert.equal(new SRT().toMarkdown('Empty'),'');
const long=new SRT();for(let i=0;i<80;i++)long.push({text:'Věta číslo '+i+' obsahuje český přeložený text. ',now:i*2});
const doc=long.toMarkdown('Dlouhé video','cs');for(let i=0;i<80;i++)assert(doc.includes('Věta číslo '+i+' obsahuje'));assert(doc.split('\n\n').length>4,'readable paragraphs');
const safe=new SRT();safe.push({text:'<script> a [odkaz](https://example.com)',now:0});assert(!safe.toMarkdown('Title').includes('<script>'));
fs.writeFileSync('test-prepis.md',doc);console.log('PASS: MD preserves all translated text independent of SRT clipping, paragraphs, Unicode, language, safe literal markup and empty output.');
