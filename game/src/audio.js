// Floodlight Derby — synthesized sound, no audio files.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx || this.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { this.ctx = null; }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.ensure();
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.15, freq = 900, delay = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power = 0.5) { this.tone(120 + power * 60, 0.12, 'sine', 0.16, 45); this.noise(0.05, 0.05, 500); }
  pass() { this.tone(95, 0.09, 'sine', 0.1, 50); }
  tackle() { this.noise(0.12, 0.12, 350); }
  post() { this.tone(880, 0.35, 'triangle', 0.1, 860); }
  save() { this.noise(0.18, 0.14, 700); this.tone(220, 0.15, 'triangle', 0.06, 160); }
  whistle(long = false) {
    const n = long ? 3 : 1;
    for (let i = 0; i < n; i++) this.tone(2350, long ? 0.42 : 0.22, 'square', 0.035, 2280, i * 0.5);
  }
  goal() {
    this.noise(1.6, 0.22, 1100);
    this.noise(1.2, 0.14, 650, 0.08);
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.09, null, i * 0.11));
  }
  click() { this.tone(660, 0.06, 'triangle', 0.06); }
}
