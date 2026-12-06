/* Incremental media storage in the extension's private filesystem (OPFS).
 * No whole-recording arrays; backpressure is bounded independently of duration. */
class RecordingDisk {
  static async create() {
    if(!navigator.storage?.getDirectory)throw Error('Prohlížeč nepodporuje průběžné ukládání. Aktualizujte Chrome.');
    const root=await navigator.storage.getDirectory();
    const directory='session-'+crypto.randomUUID();
    const dir=await root.getDirectoryHandle(directory,{create:true});
    const disk=new RecordingDisk(directory);
    try {
      for(const format of ['mp4','mp3']){
        const handle=await dir.getFileHandle('recording.'+format,{create:true});
        disk.writers[format]=await handle.createWritable();
      }
      return disk;
    } catch(e){await disk.abort();throw e;}
  }
  constructor(directory){this.directory=directory;this.writers={};this.sizes={mp4:0,mp3:0};this.queue=Promise.resolve();this.queued=0;this.error=null;}
  append(format,chunk){
    if(this.error)return Promise.reject(this.error);
    const size=chunk.size??chunk.byteLength;
    if(this.queued+size>64*1024*1024){this.error=Error('Disk nestíhá zapisovat nahrávku. Uvolněte místo nebo zavřete náročné aplikace.');return Promise.reject(this.error);}
    this.queued+=size;
    const task=this.queue.then(async()=>{
      if(this.error)throw this.error;
      await this.writers[format].write(chunk);this.sizes[format]+=size;
    }).catch(e=>{this.error=e;throw e;}).finally(()=>{this.queued-=size;});
    this.queue=task.catch(()=>{});return task;
  }
  async close(){
    await this.queue;
    const results=await Promise.allSettled(Object.values(this.writers).map(w=>w.close()));
    for(const result of results)if(result.status==='rejected'&&!this.error)this.error=result.reason;
    this.writers={};
    if(this.error)throw Error('Ukládání na disk selhalo: '+this.error.message);
    return {directory:this.directory,sizes:{...this.sizes}};
  }
  async abort(){await this.queue;await Promise.allSettled(Object.values(this.writers).map(w=>w.abort()));this.writers={};await RecordingDisk.remove(this.directory);}
  static async file(directory,format){
    if(!/^session-[a-f0-9-]+$/.test(directory)||!['mp4','mp3'].includes(format))throw Error('Neplatný odkaz na nahrávku.');
    const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle(directory);
    return (await dir.getFileHandle('recording.'+format)).getFile();
  }
  static async remove(directory){
    if(!/^session-[a-f0-9-]+$/.test(directory||''))return;
    try {const root=await navigator.storage.getDirectory();await root.removeEntry(directory,{recursive:true});}catch(e){/* Committed media stays available if cleanup is delayed. */}
  }
}
