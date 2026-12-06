/* SRT from translated text fragments and the local output-audio clock.
 * Gemini provides no word timestamps here; cue alignment is an estimate. */
class SrtTimeline {
  constructor(origin=0) { this.origin=origin; this.cues=[]; this.pending=null; this.lastAudio=null; }
  push({text='',now=0,audioStart,audioEnd}={}) {
    const at=Math.max(0,now-this.origin);
    const audio=Number.isFinite(audioStart)&&Number.isFinite(audioEnd)&&audioEnd>audioStart
      ? {start:Math.max(0,audioStart-this.origin),end:Math.max(0,audioEnd-this.origin),at} : null;
    if (audio) this.lastAudio=audio;
    const fragment=String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/\s+/g,' ');
    if (fragment.trim()) {
      const p=this.pending;
      if (p && (/[.!?…]["”’»)]*\s*$/.test(p.text) || p.text.length>=84 || at-p.last>1.5)) this.flush();
      const window=audio || (this.lastAudio && at-this.lastAudio.at<.5 ? this.lastAudio : null);
      if (!this.pending) this.pending={start:window?.start??at,end:window?.end??at,text:'',last:at,hasAudio:!!window};
      this.pending.text+=fragment;this.pending.last=at;
      this.pending.end=Math.max(this.pending.end,at);
    }
    if (audio&&this.pending) {
      if (!this.pending.hasAudio) this.pending.start=audio.start;
      this.pending.hasAudio=true;
      this.pending.end=Math.max(this.pending.end,audio.end);
    }
  }
  flush(){if(this.pending?.text.trim())this.cues.push(this.pending);this.pending=null;}
  toMarkdown(title,lang='') {
    // Use every translated fragment, independent of subtitle timing or line wrapping.
    const source=[...this.cues,...(this.pending?[this.pending]:[])];
    const text=source.reduce((all,c)=>all+(/[.!?…]$/.test(all)&&/^\S/.test(c.text)?' ':'')+c.text,'').replace(/\s+/g,' ').trim();
    if(!text)return '';
    const escape=value=>String(value).replace(/\\/g,'\\\\').replace(/([`*_{}\[\]()<>#|~])/g,'\\$1');
    const paragraphs=[];let paragraph='';
    for(const sentence of text.split(/(?<=[.!?…])\s+/u)){
      paragraph+=(paragraph?' ':'')+sentence;
      if(paragraph.length>=600){paragraphs.push(escape(paragraph));paragraph='';}
    }
    if(paragraph)paragraphs.push(escape(paragraph));
    return '# '+escape(String(title||'Přepis videa').replace(/\s+/g,' ').trim())+'\n\n'+(lang?'**Jazyk:** '+escape(lang)+'\n\n':'')+paragraphs.join('\n\n')+'\n';
  }
  static timestamp(ms){ms=Math.max(0,Math.round(ms));const pad=(v,n=2)=>String(v).padStart(n,'0');return `${pad(Math.floor(ms/3600000))}:${pad(Math.floor(ms/60000)%60)}:${pad(Math.floor(ms/1000)%60)},${pad(ms%1000,3)}`;}
  static lines(text){
    const words=text.trim().split(/\s+/),lines=[];let line='';
    for(let word of words){
      if(line&&line.length+1+word.length>42){lines.push(line);line='';}
      while(word.length>42){if(line){lines.push(line);line='';}lines.push(word.slice(0,42));word=word.slice(42);}
      if(word)line+=(line?' ':'')+word;
    }
    if(line)lines.push(line);return lines;
  }
  toSrt(duration=Infinity){
    const source=[...this.cues,...(this.pending?.text.trim()?[this.pending]:[])];
    const result=[];let previousEnd=0;const limit=Number.isFinite(duration)?Math.max(0,Math.floor(duration*1000)):Infinity;
    for(const c of source){
      const lines=SrtTimeline.lines(c.text),groups=[];for(let i=0;i<lines.length;i+=2)groups.push(lines.slice(i,i+2).join('\r\n'));
      const start=Math.max(previousEnd,Math.round(c.start*1000));
      const estimated=c.hasAudio?c.end:Math.max(c.end,c.start+Math.min(6,Math.max(1,c.text.trim().length/15)));
      const end=Math.min(limit,Math.max(start+groups.length,Math.round(estimated*1000)));
      if(end<=start)continue;
      const total=groups.reduce((n,t)=>n+t.length,0);let cursor=start,weight=0;
      for(let i=0;i<groups.length;i++){
        weight+=groups[i].length;
        const until=i===groups.length-1?end:Math.min(end,Math.max(cursor+1,start+Math.round((end-start)*weight/total)));
        if(until<=cursor)continue;
        const plain=groups[i].replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        result.push(`${result.length+1}\r\n${SrtTimeline.timestamp(cursor)} --> ${SrtTimeline.timestamp(until)}\r\n${plain}\r\n`);cursor=until;
      }
      previousEnd=end;
    }
    return result.length?result.join('\r\n')+'\r\n':'';
  }
}
