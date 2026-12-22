// Synthesised JJK-style sound effects with the Web Audio API (no audio files).
// Blue = deep swirl, Red = crack + boom, Purple = rising charge + blast,
// Infinity = airy shimmer, Domain = deep drone + bell.

export class JJKSound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.triggers = 0; // test hook: how many sounds were started
  }

  /** Must be called from a user gesture (tap) so the browser allows audio. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.6;
        // gentle limiter so loud effects do not clip
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.ratio.value = 6;
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* no audio available */ }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.6;
  }

  _ok() {
    return !!(this.ctx && this.master && !this.muted);
  }

  // --- building blocks -----------------------------------------------------
  _now() { return this.ctx.currentTime; }

  _env(gainNode, t0, attack, hold, release, peak) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.setValueAtTime(Math.max(0.0002, peak), t0 + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  }

  _tone(type, freq, t0, dur, peak, opts = {}) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    if (opts.detune) o.detune.value = opts.detune;
    let node = o;
    if (opts.lp) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opts.lp, t0);
      if (opts.lpTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, opts.lpTo), t0 + dur);
      node.connect(f); node = f;
    }
    node.connect(g);
    g.connect(this.master);
    this._env(g, t0, opts.attack ?? 0.02, opts.hold ?? Math.max(0.01, dur * 0.35), opts.release ?? Math.max(0.05, dur * 0.6), peak);
    o.start(t0);
    o.stop(t0 + dur + 0.2);
  }

  _noise(t0, dur, peak, filterType, f0, f1, q = 1) {
    const len = Math.max(0.1, dur + 0.15);
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * len), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = this.ctx.createGain();
    src.connect(f); f.connect(g); g.connect(this.master);
    this._env(g, t0, 0.02, Math.max(0.01, dur * 0.3), Math.max(0.05, dur * 0.7), peak);
    src.start(t0);
    src.stop(t0 + len);
  }

  // --- effects -------------------------------------------------------------
  /** Blue: whirlpool, energy pulls inward. */
  blue() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    this._tone('sine', 70, t, 1.4, 0.5, { to: 150, attack: 0.12 });
    this._tone('triangle', 140, t, 1.3, 0.16, { to: 300, lp: 600, attack: 0.2 });
    this._noise(t, 1.3, 0.14, 'bandpass', 350, 1400, 2.2);   // water swirl
    this._noise(t + 0.5, 0.7, 0.1, 'bandpass', 1400, 300, 2.5); // collapsing pull
    for (let i = 0; i < 5; i++) {
      this._tone('sine', 880 + i * 220, t + 0.15 + i * 0.11, 0.5, 0.06, { to: 300, attack: 0.04 });
    }
  }

  /** Red: sharp crack, reversed thump and boom. */
  red() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    this._noise(t, 0.18, 0.42, 'highpass', 1800, 900, 1.2);      // crack
    this._tone('sawtooth', 900, t, 0.35, 0.16, { to: 180, lp: 2200, lpTo: 500, attack: 0.005 });
    this._tone('square', 420, t + 0.02, 0.25, 0.08, { to: 120, lp: 1200, attack: 0.005 });
    this._tone('sine', 120, t + 0.05, 0.9, 0.65, { to: 38, attack: 0.008 }); // boom
    this._noise(t + 0.04, 0.8, 0.3, 'lowpass', 700, 120, 0.9);
    this._noise(t + 0.12, 0.45, 0.12, 'bandpass', 2400, 700, 3); // sparks
  }

  /** Hollow Purple: rising charge for ~1.9 s. */
  purpleCharge() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    const dur = 1.9;
    this._tone('sawtooth', 55, t, dur, 0.28, { to: 220, lp: 400, lpTo: 1600, attack: 0.15, hold: 1.2, release: 0.35 });
    this._tone('sine', 82, t, dur, 0.32, { to: 330, attack: 0.2, hold: 1.2, release: 0.3 });
    // wobbling tremolo layer
    for (let i = 0; i < 14; i++) {
      const f = 180 + i * i * 5;
      this._tone('triangle', f, t + i * (dur / 15), 0.22, 0.05 + i * 0.007, { to: f * 1.25, attack: 0.03 });
    }
    this._noise(t, dur, 0.2, 'bandpass', 300, 2600, 2.4); // rising wind
  }

  /** Hollow Purple release: big blast. */
  purpleBlast() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    this._tone('sine', 150, t, 1.6, 0.9, { to: 28, attack: 0.006 });           // sub drop
    this._tone('sawtooth', 320, t, 0.9, 0.22, { to: 40, lp: 2600, lpTo: 160, attack: 0.005 });
    this._noise(t, 1.4, 0.55, 'lowpass', 3800, 90, 0.7);                       // explosion tail
    this._noise(t, 0.25, 0.45, 'highpass', 3000, 1200, 1);                     // crack
    this._noise(t + 0.1, 1.0, 0.2, 'bandpass', 1400, 200, 1.8);                // debris
    this._tone('sine', 640, t + 0.02, 0.6, 0.12, { to: 90, attack: 0.01 });
  }

  /** Infinity: soft airy shimmer. */
  infinity() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    const partials = [523.25, 784, 1046.5, 1568];
    partials.forEach((f, i) => {
      this._tone('sine', f, t, 1.8, 0.09 - i * 0.012, { attack: 0.25, hold: 0.6, release: 1.0 });
      this._tone('sine', f * 1.005, t + 0.05, 1.6, 0.05, { attack: 0.3, hold: 0.5, release: 0.9 });
    });
    this._noise(t, 1.6, 0.06, 'highpass', 4000, 6500, 0.7);   // air / glass
    this._tone('sine', 1760, t + 0.25, 0.9, 0.05, { to: 1320, attack: 0.05 }); // chime drop
  }

  /** Domain Expansion: deep drone, swell and temple bell. */
  domain() {
    if (!this._ok()) return;
    this.triggers++;
    const t = this._now();
    this._tone('sine', 36, t, 5.5, 0.55, { to: 30, attack: 0.8, hold: 3.2, release: 1.5 });
    this._tone('sawtooth', 72, t, 5.0, 0.14, { to: 48, lp: 300, lpTo: 120, attack: 1.0, hold: 2.6, release: 1.4 });
    this._tone('triangle', 144, t + 0.1, 4.0, 0.07, { to: 96, attack: 1.2, hold: 2.0, release: 1.2 });
    this._noise(t, 4.6, 0.12, 'bandpass', 120, 700, 1.1);       // whoosh swell
    this._noise(t + 0.2, 2.4, 0.05, 'highpass', 3000, 5000, 0.6); // stars
    // bell
    [1, 2.01, 2.98, 4.2].forEach((k, i) => {
      this._tone('sine', 196 * k, t + 0.45, 3.2 - i * 0.4, 0.16 / (i + 1), { attack: 0.01, hold: 0.3, release: 2.4 });
    });
  }

  /** Short confirmation blip when a hand is detected after nothing. */
  detect() {
    if (!this._ok()) return;
    const t = this._now();
    this._tone('sine', 660, t, 0.14, 0.05, { to: 880, attack: 0.01, hold: 0.03, release: 0.08 });
  }
}
