import { composeLoop, midiToHz, stepSeconds, THEMES, type Loop, type NoteEvent } from '../core/music';
import { musicVolume, sfxVolume } from './settings';
import type { StepKind } from '../core/footsteps';

/**
 * Tiny synthesized SFX and procedural music (core/music.ts) via Web Audio (no audio files).
 * The AudioContext is created lazily and resumed on the first user gesture (browser autoplay rules).
 */
export type Sfx =
  | 'meow'
  | 'smash'
  | 'power'
  | 'powerOver'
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
  | 'boing'
  | 'tink'
  | 'crack'
  | 'lever'
  | 'gust'
  | 'bell'
  | 'grab'
  | 'screech'
  | 'tick'
  | 'tide'
  | 'purr'
  | 'splash'
  | 'paddle'
  | 'bubble'
  | 'shimmer'
  | 'box';

const MASTER_VOLUME = 0.25;
const MUSIC_VOLUME = 0.55;
/** Music volume while the game is paused. */
const MUSIC_DUCKED = 0.18;
/** How far ahead notes are scheduled, s; the scheduler runs every SCHEDULE_MS. */
const LOOKAHEAD = 0.15;
const SCHEDULE_MS = 25;

/** Short decaying white-noise burst (hi-hat source). */
function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * 0.05);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  return buf;
}

/** Synthesizes one music event at time `t` into `out`. `dt` = seconds per 16th note. */
function playVoice(ctx: BaseAudioContext, out: AudioNode, e: NoteEvent, t: number, dt: number, noise: AudioBuffer): void {
  const dur = e.len * dt;
  if (e.voice === 'hat') {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.value = 0.16 * e.vel;
    src.connect(f).connect(g).connect(out);
    src.start(t);
    return;
  }
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  let node: AudioNode = osc;
  let peak: number;
  if (e.voice === 'kick') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    peak = 0.5 * e.vel;
  } else {
    osc.frequency.value = midiToHz(e.midi!);
    osc.type = e.voice === 'arp' ? 'square' : 'triangle';
    peak = VOICE_GAIN[e.voice] * e.vel;
    if (e.voice === 'arp') {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1500;
      osc.connect(f);
      node = f;
    }
  }
  const end = e.voice === 'kick' ? t + 0.15 : t + dur * 0.95;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  node.connect(g).connect(out);
  osc.start(t);
  osc.stop(end + 0.02);
}

/** Peak gain per melodic voice (before velocity). */
const VOICE_GAIN: Record<'bass' | 'arp' | 'lead', number> = { bass: 0.32, arp: 0.09, lead: 0.3 };

/**
 * Renders `seconds` of a theme offline, at the in-game output level (master × music volume).
 * `only` keeps a single voice, to measure the mix. Used by tests and to export listenable WAVs.
 */
export async function renderMusic(themeId: string, seconds: number, only?: NoteEvent['voice']): Promise<AudioBuffer> {
  const rate = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate);
  const out = ctx.createGain();
  out.gain.value = MASTER_VOLUME * MUSIC_VOLUME;
  out.connect(ctx.destination);
  const loop = composeLoop(THEMES[themeId] ?? THEMES.menu!);
  const dt = stepSeconds(loop.theme.bpm);
  const noise = makeNoise(ctx);
  for (let step = 0, t = 0; t < seconds; step++, t += dt)
    for (const e of loop.events) if (e.step === step % loop.steps && (!only || e.voice === only)) playVoice(ctx, out, e, t, dt, noise);
  return ctx.startRendering();
}

class AudioSystem {
  private ctx?: AudioContext;
  private master?: GainNode;
  /** Sound effects go through this bus (volume setting). */
  private sfxBus?: GainNode;
  muted = false;

  // --- music
  private musicBus?: GainNode;
  private noiseBuf?: AudioBuffer;
  /** Theme requested by the current scene (starts once audio is unlocked). */
  private wantTheme: string | null = null;
  private loop?: Loop;
  /** Events per 16th-note step of the current loop. */
  private byStep: NoteEvent[][] = [];
  private step = 0;
  private nextTime = 0;
  private timer?: ReturnType<typeof setInterval>;
  private ducked = false;

  /** Call from a user-gesture handler (keydown/click) to unlock audio. */
  unlock(): void {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicLevel();
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = sfxVolume.get() / 10;
      this.sfxBus.connect(this.master);
      if (this.wantTheme) this.startMusic();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Plays a theme from core/music.ts (by id; unknown ids use the menu theme). No-op if already playing. */
  playMusic(id: string): void {
    if (this.wantTheme === id && this.timer) return;
    this.wantTheme = id;
    this.startMusic();
  }

  stopMusic(): void {
    this.wantTheme = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Music bus gain: designed level × volume setting, lowered while ducked. */
  private musicLevel(): number {
    return (this.ducked ? MUSIC_DUCKED : MUSIC_VOLUME) * (musicVolume.get() / 10);
  }

  /** Lowers the music (pause menu) or restores it. */
  duckMusic(on: boolean): void {
    this.ducked = on;
    const ctx = this.ctx;
    if (ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicLevel(), ctx.currentTime, 0.08);
  }

  /** Applies the volume settings (call after changing them). */
  applyVolumes(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.musicBus?.gain.setTargetAtTime(this.musicLevel(), ctx.currentTime, 0.03);
    this.sfxBus?.gain.setTargetAtTime(sfxVolume.get() / 10, ctx.currentTime, 0.03);
  }

  private startMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.wantTheme) return;
    this.loop = composeLoop(THEMES[this.wantTheme] ?? THEMES.menu!);
    this.byStep = Array.from({ length: this.loop.steps }, () => []);
    for (const e of this.loop.events) this.byStep[e.step]!.push(e);
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    this.duckMusic(this.ducked);
    if (!this.timer) this.timer = setInterval(() => this.schedule(), SCHEDULE_MS);
  }

  private schedule(): void {
    const ctx = this.ctx;
    const loop = this.loop;
    if (!ctx || !loop || ctx.state !== 'running') return;
    // Background tabs throttle timers: skip what was missed instead of playing it all at once.
    if (this.nextTime < ctx.currentTime - 0.1) this.nextTime = ctx.currentTime + 0.05;
    const dt = stepSeconds(loop.theme.bpm);
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      for (const e of this.byStep[this.step]!) this.voice(e, this.nextTime, dt);
      this.step = (this.step + 1) % loop.steps;
      this.nextTime += dt;
    }
  }

  private voice(e: NoteEvent, t: number, dt: number): void {
    this.noiseBuf ??= makeNoise(this.ctx!);
    playVoice(this.ctx!, this.musicBus!, e, t, dt, this.noiseBuf);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
    return this.muted;
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol = 1, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, highpass: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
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
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start();
  }

  /** A soft footstep on a kind of ground. */
  footstep(kind: StepKind): void {
    if (!this.ctx || this.muted) return;
    const v = 0.35;
    switch (kind) {
      case 'grass':
        return this.noise(0.05, 0.12 * v * 2, 2500);
      case 'dirt':
        return this.noise(0.05, 0.18 * v * 2, 900);
      case 'sand':
        return this.noise(0.07, 0.14 * v * 2, 1800);
      case 'stone':
        this.noise(0.025, 0.2 * v * 2, 3000);
        return this.tone('triangle', 900, 700, 0.03, 0.08 * v * 2);
      case 'wood':
        return this.tone('triangle', 260, 180, 0.06, 0.25 * v * 2);
      case 'ice':
        return this.tone('sine', 2200, 1900, 0.04, 0.08 * v * 2);
      case 'mud':
        this.tone('sine', 180, 90, 0.09, 0.2 * v * 2);
        return this.noise(0.06, 0.08 * v * 2, 400);
    }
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
      case 'crack': // planks giving way
        this.noise(0.12, 0.5, 1200);
        return this.tone('triangle', 320, 90, 0.25, 0.35, 0.05);
      case 'lever':
        this.tone('square', 220, 180, 0.06, 0.3);
        this.tone('triangle', 140, 70, 0.4, 0.4, 0.08);
        return this.noise(0.5, 0.25, 300);
      case 'bell':
        [1568, 2093, 1568, 2637].forEach((f, i) => this.tone('sine', f, f * 0.995, 0.35, 0.35, i * 0.09));
        return;
      case 'grab': // pulling up onto a ledge
        this.noise(0.06, 0.25, 1500);
        return this.tone('triangle', 330, 520, 0.08, 0.25);
      case 'screech': // the seagull aims: a falling cry
        this.tone('sawtooth', 1400, 900, 0.18, 0.18);
        return this.tone('sawtooth', 1250, 700, 0.22, 0.16, 0.16);
      case 'meow': // rises, holds, falls: a question
        this.tone('sawtooth', 520, 880, 0.12, 0.3);
        this.tone('sawtooth', 880, 820, 0.14, 0.3, 0.11);
        return this.tone('sawtooth', 820, 430, 0.24, 0.26, 0.24);
      case 'smash': // pottery
        this.noise(0.25, 0.7, 1800);
        [1900, 1400, 2300].forEach((f, i) => this.tone('triangle', f, f * 0.6, 0.12, 0.25, i * 0.04));
        return;
      case 'power':
        [440, 660, 880, 1320].forEach((f, i) => this.tone('sine', f, f * 1.05, 0.14, 0.35, i * 0.05));
        return;
      case 'powerOver':
        return this.tone('sine', 700, 300, 0.25, 0.3);
      case 'purr': // a low rumble in a few pulses
        for (let i = 0; i < 5; i++) this.tone('sawtooth', 48, 42, 0.14, 0.12, i * 0.16);
        return this.noise(0.8, 0.05, 60);
      case 'tick': // a pressure plate running out
        return this.tone('square', 1200, 1200, 0.03, 0.18);
      case 'tide': // the water starts rising
        this.noise(1.2, 0.2, 200);
        return this.tone('sine', 90, 140, 1.2, 0.2);
      case 'gust':
        return this.noise(0.9, 0.18, 500);
      case 'splash': // falling into the water
        this.noise(0.45, 0.55, 500);
        return this.tone('sine', 260, 70, 0.3, 0.35);
      case 'paddle': // a frantic paw slapping the water
        return this.noise(0.07, 0.16 + Math.random() * 0.08, 1400 + Math.random() * 800);
      case 'bubble': // air escaping while sinking
        return this.tone('sine', 320 + Math.random() * 200, 900 + Math.random() * 300, 0.07, 0.18);
      case 'tink': // scratch bouncing off spines
        this.tone('square', 1800, 1500, 0.05, 0.25);
        return this.tone('sine', 2400, 2200, 0.09, 0.2, 0.03);
      case 'shimmer': // light bridges lighting up: a soft rising chime
        [784, 1175, 1568].forEach((f, i) => this.tone('sine', f, f * 1.01, 0.3, 0.22, i * 0.06));
        return;
      case 'box': // into a cardboard box and out of the other: a rustle and a pop
        this.noise(0.12, 0.35, 700);
        return this.tone('sine', 300, 700, 0.1, 0.35, 0.12);
    }
  }
}

export const audio = new AudioSystem();
