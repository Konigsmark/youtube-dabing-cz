// Collect full-rate mono PCM for MP3. The output stays silent: playback has its own route.
class RecordingProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.recording = false;
    this.pcm = new Int16Array(4096);
    this.used = 0;
    this.port.onmessage = ({data}) => {
      if (data.type === 'start') this.recording = true;
      if (data.type === 'stop') {
        this.recording = false;
        this.flush();
        // Ordered after every PCM message, including the final partial block.
        this.port.postMessage({type: 'stopped'});
      }
    };
  }

  flush() {
    if (!this.used) return;
    const pcm = this.used === this.pcm.length ? this.pcm : this.pcm.slice(0, this.used);
    this.port.postMessage({type: 'pcm', pcm: pcm.buffer}, [pcm.buffer]);
    this.pcm = new Int16Array(4096);
    this.used = 0;
  }

  process(inputs, outputs) {
    if (this.recording) {
      const input = inputs[0]?.[0];
      // Keep gaps in speech on the recording timeline, even with no connected source.
      const length = input?.length || outputs[0]?.[0]?.length || 0;
      for (let i = 0; i < length; i++) {
        this.pcm[this.used++] = Math.round(Math.max(-1, Math.min(1, input?.[i] || 0)) * 32767);
        if (this.used === this.pcm.length) this.flush();
      }
    }
    return true;
  }
}
registerProcessor('recording-processor', RecordingProcessor);
