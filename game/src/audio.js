// Tiny WebAudio synth: no audio files, everything generated.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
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

  noise(dur, gain = 0.15, filterFreq = 900, delay = 0, swell = false) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const g = this.ctx.createGain();
    if (swell) {
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    } else {
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  click() { this.tone(660, 0.07, 'triangle', 0.08, 880); }
  kick(power = 0.5) {
    this.tone(120 + power * 60, 0.12, 'sine', 0.16 + power * 0.12, 45);
    this.noise(0.06, 0.05, 500);
  }
  pass() { this.tone(150, 0.09, 'sine', 0.1, 60); }
  tackle() { this.noise(0.12, 0.1, 350); this.tone(90, 0.12, 'triangle', 0.1, 50); }
  post() { this.tone(1180, 0.35, 'triangle', 0.12, 1150); this.tone(1770, 0.22, 'sine', 0.05, 1700); }
  whistle(long = false) {
    const n = long ? 3 : 1;
    for (let i = 0; i < n; i++) {
      this.tone(2350, long ? 0.32 : 0.22, 'square', 0.035, 2280, i * 0.38);
      this.noise(long ? 0.3 : 0.2, 0.03, 2600, i * 0.38);
    }
  }
  goal() {
    this.noise(1.6, 0.22, 1100, 0, true);
    this.noise(1.2, 0.14, 700, 0.1, true);
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.09, null, i * 0.11));
  }
  save() { this.noise(0.18, 0.12, 600); this.tone(200, 0.15, 'sine', 0.1, 90); }
}
