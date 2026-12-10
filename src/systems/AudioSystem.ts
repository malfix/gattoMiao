/**
 * Tiny synthesized SFX via Web Audio (no audio files).
 * The AudioContext is created lazily and resumed on the first user gesture (browser autoplay rules).
 */
export type Sfx =
  | 'jump'
  | 'doubleJump'
  | 'dash'
  | 'scratch'
  | 'break'
  | 'pickup'
  | 'open'
  | 'checkpoint'
  | 'hurt'
  | 'zap'
  | 'win'
  | 'select'
  | 'boing';

class AudioSystem {
  private ctx?: AudioContext;
  private master?: GainNode;
  muted = false;

  /** Call from a user-gesture handler (keydown/click) to unlock audio. */
  unlock(): void {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.25;
    return this.muted;
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, highpass: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  play(s: Sfx): void {
    if (!this.ctx || this.muted) return;
    switch (s) {
      case 'jump':
        return this.tone('square', 280, 560, 0.12, 0.35);
      case 'doubleJump':
        return this.tone('square', 480, 960, 0.12, 0.3);
      case 'dash':
        this.noise(0.15, 0.5, 900);
        return this.tone('sawtooth', 600, 200, 0.15, 0.2);
      case 'scratch':
        return this.noise(0.08, 0.6, 2500);
      case 'break':
        this.noise(0.2, 0.7, 400);
        return this.tone('triangle', 200, 80, 0.2, 0.4);
      case 'pickup':
        this.tone('sine', 880, 880, 0.08, 0.5);
        return this.tone('sine', 1320, 1320, 0.12, 0.5, 0.08);
      case 'open':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.15, 0.5, i * 0.08));
        return;
      case 'checkpoint':
        this.tone('triangle', 660, 660, 0.1, 0.5);
        return this.tone('triangle', 990, 990, 0.15, 0.5, 0.1);
      case 'hurt': // "miao"
        this.tone('sawtooth', 700, 950, 0.12, 0.35);
        return this.tone('sawtooth', 950, 450, 0.25, 0.35, 0.12);
      case 'zap':
        return this.tone('square', 900, 120, 0.25, 0.3);
      case 'win':
        [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.18, 0.5, i * 0.12));
        return;
      case 'select':
        return this.tone('sine', 660, 990, 0.1, 0.4);
      case 'boing':
        this.tone('sine', 140, 520, 0.18, 0.5);
        return this.tone('triangle', 260, 780, 0.22, 0.25, 0.04);
    }
  }
}

export const audio = new AudioSystem();
