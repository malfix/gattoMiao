/**
 * Procedural background music: each theme is composed into a short loop of note events on a
 * 16th-note grid. Pure and deterministic (seeded), so it is testable and every theme always
 * sounds the same; systems/AudioSystem.ts plays the events.
 */

export type Voice = 'bass' | 'arp' | 'lead' | 'kick' | 'hat';

export interface NoteEvent {
  /** 16th-note index within the loop. */
  step: number;
  voice: Voice;
  /** MIDI note number (melodic voices only). */
  midi?: number;
  /** Length in 16th notes. */
  len: number;
  /** 0..1 */
  vel: number;
}

export interface Theme {
  id: string;
  /** MIDI note of the tonic (e.g. 60 = C4). */
  root: number;
  /** Semitone offsets of the scale degrees from the root. */
  scale: number[];
  /** Chord per bar, as a 0-based scale degree (triads built in the scale). */
  chords: number[];
  bpm: number;
  /** 'soft' drops the kick and thins the hats (calm themes). */
  drums: 'full' | 'soft';
  seed: number;
}

export interface Loop {
  theme: Theme;
  /** Loop length in 16th notes. */
  steps: number;
  events: NoteEvent[];
}

export const STEPS_PER_BAR = 16;

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

/** One theme for the menus and one per level (keys match level keys). */
export const THEMES: Record<string, Theme> = {
  menu: { id: 'menu', root: 60, scale: MAJOR, chords: [0, 5, 3, 4], bpm: 96, drums: 'soft', seed: 11 },
  level1: { id: 'level1', root: 65, scale: MAJOR, chords: [0, 3, 5, 4], bpm: 112, drums: 'full', seed: 21 },
  level2: { id: 'level2', root: 67, scale: MAJOR, chords: [0, 4, 5, 3], bpm: 118, drums: 'full', seed: 37 },
  level3: { id: 'level3', root: 62, scale: DORIAN, chords: [0, 6, 5, 6], bpm: 126, drums: 'full', seed: 53 },
  level4: { id: 'level4', root: 57, scale: MINOR, chords: [0, 5, 2, 6], bpm: 92, drums: 'soft', seed: 71 },
  level5: { id: 'level5', root: 64, scale: MAJOR, chords: [0, 5, 3, 4], bpm: 132, drums: 'full', seed: 89 },
  level6: { id: 'level6', root: 60, scale: DORIAN, chords: [0, 3, 0, 4], bpm: 104, drums: 'full', seed: 97 },
  level7: { id: 'level7', root: 62, scale: MINOR, chords: [0, 6, 5, 4], bpm: 120, drums: 'soft', seed: 103 },
  level10: { id: 'level10', root: 62, scale: MAJOR, chords: [0, 4, 5, 3], bpm: 108, drums: 'soft', seed: 131 },
  level11: { id: 'level11', root: 65, scale: MAJOR, chords: [0, 5, 3, 4], bpm: 124, drums: 'full', seed: 137 },
  level12: { id: 'level12', root: 60, scale: DORIAN, chords: [0, 3, 4, 0], bpm: 112, drums: 'full', seed: 139 },
  level13: { id: 'level13', root: 64, scale: MINOR, chords: [0, 5, 6, 4], bpm: 118, drums: 'soft', seed: 149 },
  level14: { id: 'level14', root: 57, scale: DORIAN, chords: [0, 6, 0, 4], bpm: 96, drums: 'soft', seed: 151 },
  level15: { id: 'level15', root: 63, scale: MAJOR, chords: [0, 3, 5, 4], bpm: 130, drums: 'full', seed: 157 },
  level16: { id: 'level16', root: 66, scale: MAJOR, chords: [0, 4, 3, 5], bpm: 120, drums: 'full', seed: 163 },
  level17: { id: 'level17', root: 59, scale: MINOR, chords: [0, 3, 6, 5], bpm: 104, drums: 'soft', seed: 167 },
  level18: { id: 'level18', root: 55, scale: MINOR, chords: [0, 6, 3, 4], bpm: 142, drums: 'full', seed: 173 },
  level19: { id: 'level19', root: 63, scale: MAJOR, chords: [0, 5, 3, 4], bpm: 116, drums: 'full', seed: 179 },
  level20: { id: 'level20', root: 60, scale: DORIAN, chords: [0, 3, 6, 4], bpm: 110, drums: 'soft', seed: 181 },
  level21: { id: 'level21', root: 67, scale: MAJOR, chords: [0, 4, 5, 0], bpm: 100, drums: 'soft', seed: 191 },
  level22: { id: 'level22', root: 58, scale: MINOR, chords: [0, 6, 5, 6], bpm: 128, drums: 'full', seed: 193 },
  level23: { id: 'level23', root: 62, scale: MAJOR, chords: [0, 3, 4, 5], bpm: 122, drums: 'full', seed: 197 },
  level24: { id: 'level24', root: 65, scale: DORIAN, chords: [0, 4, 3, 4], bpm: 118, drums: 'full', seed: 199 },
  level25: { id: 'level25', root: 57, scale: MINOR, chords: [0, 3, 5, 6], bpm: 106, drums: 'soft', seed: 211 },
  level26: { id: 'level26', root: 56, scale: MINOR, chords: [0, 5, 6, 4], bpm: 112, drums: 'soft', seed: 223 },
  level27: { id: 'level27', root: 54, scale: MINOR, chords: [0, 6, 4, 5], bpm: 146, drums: 'full', seed: 227 },
  // World 4, the lantern garden: pentatonic-flavoured dorian and minor, gentler drums.
  level28: { id: 'level28', root: 62, scale: DORIAN, chords: [0, 3, 4, 3], bpm: 104, drums: 'soft', seed: 229 },
  level29: { id: 'level29', root: 64, scale: MAJOR, chords: [0, 5, 3, 4], bpm: 112, drums: 'soft', seed: 233 },
  level30: { id: 'level30', root: 59, scale: MINOR, chords: [0, 5, 6, 4], bpm: 108, drums: 'soft', seed: 239 },
  level31: { id: 'level31', root: 61, scale: DORIAN, chords: [0, 6, 3, 4], bpm: 118, drums: 'full', seed: 241 },
  level32: { id: 'level32', root: 66, scale: MAJOR, chords: [0, 3, 5, 4], bpm: 120, drums: 'full', seed: 251 },
  level33: { id: 'level33', root: 57, scale: MINOR, chords: [0, 3, 6, 5], bpm: 100, drums: 'soft', seed: 257 },
  level34: { id: 'level34', root: 63, scale: DORIAN, chords: [0, 4, 0, 6], bpm: 124, drums: 'full', seed: 263 },
  level35: { id: 'level35', root: 60, scale: MINOR, chords: [0, 6, 5, 4], bpm: 114, drums: 'soft', seed: 269 },
  level36: { id: 'level36', root: 53, scale: MINOR, chords: [0, 6, 3, 5], bpm: 148, drums: 'full', seed: 271 },
  // Secret levels: brighter takes on their world's colour.
  secret1: { id: 'secret1', root: 62, scale: MAJOR, chords: [0, 4, 5, 3], bpm: 126, drums: 'full', seed: 337 },
  secret2: { id: 'secret2', root: 60, scale: DORIAN, chords: [0, 3, 4, 5], bpm: 120, drums: 'full', seed: 347 },
  secret3: { id: 'secret3', root: 63, scale: MAJOR, chords: [0, 5, 4, 3], bpm: 130, drums: 'full', seed: 349 },
  secret4: { id: 'secret4', root: 65, scale: DORIAN, chords: [0, 4, 3, 5], bpm: 116, drums: 'soft', seed: 353 },
  secret5: { id: 'secret5', root: 57, scale: MINOR, chords: [0, 3, 5, 4], bpm: 132, drums: 'full', seed: 359 },
  // World 5, the shadow ruins: low, minor and dorian, slower, a darker colour than the garden.
  level37: { id: 'level37', root: 55, scale: DORIAN, chords: [0, 5, 3, 4], bpm: 98, drums: 'soft', seed: 277 },
  level38: { id: 'level38', root: 57, scale: MINOR, chords: [0, 3, 4, 6], bpm: 104, drums: 'soft', seed: 281 },
  level39: { id: 'level39', root: 54, scale: DORIAN, chords: [0, 6, 4, 3], bpm: 110, drums: 'soft', seed: 283 },
  level40: { id: 'level40', root: 56, scale: MINOR, chords: [0, 5, 6, 4], bpm: 116, drums: 'full', seed: 293 },
  level41: { id: 'level41', root: 59, scale: DORIAN, chords: [0, 3, 6, 4], bpm: 120, drums: 'full', seed: 307 },
  level42: { id: 'level42', root: 53, scale: MINOR, chords: [0, 4, 5, 3], bpm: 108, drums: 'soft', seed: 311 },
  level43: { id: 'level43', root: 58, scale: DORIAN, chords: [0, 6, 3, 5], bpm: 124, drums: 'full', seed: 313 },
  level44: { id: 'level44', root: 55, scale: MINOR, chords: [0, 3, 5, 6], bpm: 112, drums: 'soft', seed: 317 },
  level45: { id: 'level45', root: 52, scale: MINOR, chords: [0, 6, 5, 3], bpm: 150, drums: 'full', seed: 331 },
  level9: { id: 'level9', root: 57, scale: MINOR, chords: [0, 6, 4, 5], bpm: 138, drums: 'full', seed: 127 },
  level8: { id: 'level8', root: 59, scale: MINOR, chords: [0, 5, 3, 6], bpm: 100, drums: 'soft', seed: 113 },
};

/** MIDI note of scale degree `d` (may be negative or ≥ 7: wraps into other octaves). */
export function degreeToMidi(theme: Pick<Theme, 'root' | 'scale'>, d: number): number {
  const n = theme.scale.length;
  const oct = Math.floor(d / n);
  return theme.root + 12 * oct + theme.scale[((d % n) + n) % n]!;
}

export const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** Small seeded PRNG (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Composes a theme into a loop: bass + arpeggio + melody + drums, one bar per chord. */
export function composeLoop(theme: Theme): Loop {
  const rand = rng(theme.seed);
  const events: NoteEvent[] = [];
  const bars = theme.chords.length;

  // Melody rhythm: one 1-bar pattern of onsets, reused every bar so the tune is catchy.
  const onsets = [0, 3, 6, 8, 10, 12, 14].filter((_, i) => i === 0 || rand() < 0.7);

  theme.chords.forEach((deg, bar) => {
    const at = bar * STEPS_PER_BAR;
    const chord = [deg, deg + 2, deg + 4];

    // Bass: root on the beat, fifth before the next bar.
    events.push({ step: at, voice: 'bass', midi: degreeToMidi(theme, deg - 14), len: 6, vel: 0.9 });
    events.push({ step: at + 8, voice: 'bass', midi: degreeToMidi(theme, deg - 14), len: 4, vel: 0.7 });
    events.push({ step: at + 12, voice: 'bass', midi: degreeToMidi(theme, deg + 4 - 14), len: 4, vel: 0.6 });

    // Arpeggio: chord tones going up and down on 8th notes, an octave below the melody.
    const arp = [0, 1, 2, 1, 0, 1, 2, 1];
    arp.forEach((k, i) => events.push({ step: at + i * 2, voice: 'arp', midi: degreeToMidi(theme, chord[k]! - 7), len: 2, vel: i % 4 === 0 ? 0.8 : 0.5 }));

    // Melody: chord tones on strong steps, scale neighbours elsewhere; the last bar resolves to the tonic.
    onsets.forEach((s, i) => {
      const next = onsets[i + 1] ?? STEPS_PER_BAR;
      const last = bar === bars - 1 && i === onsets.length - 1;
      const strong = s % 4 === 0;
      const d = last ? 7 : strong ? chord[Math.floor(rand() * 3)]! + (rand() < 0.5 ? 7 : 0) : deg + Math.floor(rand() * 9);
      events.push({ step: at + s, voice: 'lead', midi: degreeToMidi(theme, d), len: Math.max(1, Math.min(next - s, 4)), vel: strong ? 0.9 : 0.65 });
    });

    // Drums.
    for (let s = 0; s < STEPS_PER_BAR; s++) {
      if (theme.drums === 'full' && (s === 0 || s === 8 || (s === 10 && bar % 2 === 1))) events.push({ step: at + s, voice: 'kick', len: 1, vel: 1 });
      if (theme.drums === 'full' ? s % 2 === 0 : s === 4 || s === 12) events.push({ step: at + s, voice: 'hat', len: 1, vel: s % 4 === 2 ? 0.6 : 0.35 });
    }
  });

  return { theme, steps: bars * STEPS_PER_BAR, events: events.sort((a, b) => a.step - b.step) };
}

/** Seconds per 16th note. */
export const stepSeconds = (bpm: number): number => 60 / bpm / 4;
