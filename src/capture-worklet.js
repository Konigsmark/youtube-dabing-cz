/* AudioWorklet: zachytává zvuk karty na audio vlákně (ne na hlavním jako starý
 * ScriptProcessorNode) → nižší latence a bez glitchů. Rovnou podvzorkuje 48k→16k
 * s jednoduchým low-pass (průměr přes okno) proti aliasingu a počítá RMS pro
 * silence-gate. Každých ~100 ms pošle na hlavní vlákno hotový Int16 16k PCM blok
 * a jeho RMS; hlavní vlákno rozhodne o odeslání do Gemini.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.outRate = 16000;
    this.ratio = sampleRate / this.outRate;                 // sampleRate = vstupní frekvence kontextu
    this.win = Math.max(1, Math.round(this.ratio));         // okno pro průměrování (low-pass)
    this.chunkSamples = Math.round(sampleRate * 0.1);        // ~100 ms vstupu
    this.buf = new Float32Array(0);
  }

  process(inputs) {
    const input = inputs[0];
    const ch = input && input[0];
    if (ch && ch.length) {
      const merged = new Float32Array(this.buf.length + ch.length);
      merged.set(this.buf, 0);
      merged.set(ch, this.buf.length);
      this.buf = merged;
      while (this.buf.length >= this.chunkSamples) {
        const chunk = this.buf.subarray(0, this.chunkSamples);
        this.emit(chunk);
        this.buf = this.buf.slice(this.chunkSamples);
      }
    }
    return true;   // drž procesor naživu
  }

  emit(chunk) {
    const outLen = Math.floor(chunk.length / this.ratio);
    if (outLen <= 0) return;
    const pcm = new Int16Array(outLen);
    let sum = 0;
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * this.ratio);
      // jednoduchý low-pass: průměr přes okno vzorků kolem cílového bodu
      let acc = 0, cnt = 0;
      for (let j = 0; j < this.win && (start + j) < chunk.length; j++) { acc += chunk[start + j]; cnt++; }
      let s = cnt ? acc / cnt : 0;
      if (s > 1) s = 1; else if (s < -1) s = -1;
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      sum += s * s;
    }
    const rms = Math.sqrt(sum / outLen);
    // přenes ArrayBuffer (transfer) — nuluje kopírování
    this.port.postMessage({ pcm: pcm.buffer, rms }, [pcm.buffer]);
  }
}
registerProcessor("capture-processor", CaptureProcessor);
