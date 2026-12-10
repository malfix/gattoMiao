import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/config';
import { composeLoop, degreeToMidi, midiToHz, STEPS_PER_BAR, THEMES } from '../../src/core/music';

describe('music', () => {
  it('has a theme for the menu and for every level', () => {
    expect(THEMES.menu).toBeDefined();
    for (const k of LEVELS) expect(THEMES[k], k).toBeDefined();
  });

  it('maps scale degrees across octaves', () => {
    const t = { root: 60, scale: [0, 2, 4, 5, 7, 9, 11] };
    expect(degreeToMidi(t, 0)).toBe(60);
    expect(degreeToMidi(t, 2)).toBe(64);
    expect(degreeToMidi(t, 7)).toBe(72);
    expect(degreeToMidi(t, -1)).toBe(59);
    expect(midiToHz(69)).toBeCloseTo(440);
  });

  for (const theme of Object.values(THEMES)) {
    describe(theme.id, () => {
      const loop = composeLoop(theme);

      it('is deterministic', () => {
        expect(composeLoop(theme)).toEqual(loop);
      });

      it('fits one bar per chord and keeps every event inside the loop', () => {
        expect(loop.steps).toBe(theme.chords.length * STEPS_PER_BAR);
        for (const e of loop.events) {
          expect(e.step).toBeGreaterThanOrEqual(0);
          expect(e.step).toBeLessThan(loop.steps);
          expect(e.vel).toBeGreaterThan(0);
          expect(e.vel).toBeLessThanOrEqual(1);
        }
      });

      it('only plays notes of its scale, in a sensible range', () => {
        const inScale = new Set(theme.scale.map((s) => (theme.root + s) % 12));
        for (const e of loop.events.filter((e) => e.midi !== undefined)) {
          expect(inScale.has(e.midi! % 12), `midi ${e.midi} (${e.voice})`).toBe(true);
          expect(e.midi!).toBeGreaterThanOrEqual(28);
          expect(e.midi!).toBeLessThanOrEqual(96);
        }
      });

      it('starts every bar with the chord root in the bass and ends the melody on the tonic', () => {
        theme.chords.forEach((deg, bar) => {
          const bass = loop.events.find((e) => e.voice === 'bass' && e.step === bar * STEPS_PER_BAR)!;
          expect(bass.midi! % 12).toBe(degreeToMidi(theme, deg) % 12);
        });
        const lead = loop.events.filter((e) => e.voice === 'lead');
        expect(lead.at(-1)!.midi! % 12).toBe(theme.root % 12);
      });
    });
  }
});
