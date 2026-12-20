import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEVELS, SECRET_LEVELS } from '../../src/config';
import { HARD_SPEED, hardLevel, mirrorLevel, variantLevel } from '../../src/core/variants';
import { heightAt, parseLevel, type Level } from '../../src/level/loader';
import { platformCells, pulledLevers, reachableFrom, reaches, routeEstimate } from '../../src/level/graph';
import { difficulty } from '../../src/level/graph';

const dir = join(__dirname, '../../public/levels');
const load = (file: string): Level => parseLevel(JSON.parse(readFileSync(join(dir, file), 'utf8')));

describe('difficulty stays coherent with the original levels (tests/unit/difficulty.baseline.json)', () => {
  const baseline = JSON.parse(readFileSync(join(__dirname, 'difficulty.baseline.json'), 'utf8')) as Record<string, { peak: number; density: number; area: number; route: number }>;
  for (const key of LEVELS) {
    const b = baseline[key];
    if (!b) continue;
    it(`${key}: no harder single move, similar density of hard moves`, () => {
      const d = difficulty(load(`${key}.json`));
      expect(d.peak).toBeLessThanOrEqual(b.peak + 0.01);
      expect(Math.abs(d.density - b.density)).toBeLessThanOrEqual(Math.max(0.25 * b.density, 0.3));
    });
  }
  it('levels 1-8 are at least 40% bigger than they were, with longer routes', () => {
    for (const key of LEVELS.slice(0, 8)) {
      const l = load(`${key}.json`);
      expect(l.width * l.depth, key).toBeGreaterThanOrEqual(baseline[key]!.area * 1.4);
      expect(routeEstimate(l), key).toBeGreaterThan(baseline[key]!.route);
    }
  });
});

describe('mirror variant', () => {
  for (const key of LEVELS)
    it(`${key} mirrored is still valid and beatable`, () => {
      const raw = JSON.parse(readFileSync(join(dir, `${key}.json`), 'utf8'));
      const m = parseLevel(mirrorLevel(raw));
      const r = reachableFrom(m, m.spawn.x, m.spawn.y);
      expect(reaches(r, m.exit.x, m.exit.y)).toBe(true);
      for (const f of m.fish) expect(reaches(r, f.x, f.y), `fish ${f.x},${f.y}`).toBe(true);
      // Mirroring twice gives the level back.
      expect(mirrorLevel(mirrorLevel(raw))).toEqual(raw);
    });
  for (const key of LEVELS)
    it(`${key} hard is still valid and beatable, without checkpoints and with faster enemies`, () => {
      const raw = JSON.parse(readFileSync(join(dir, `${key}.json`), 'utf8'));
      const h = parseLevel(hardLevel(raw));
      expect(h.checkpoints).toEqual([]);
      const r = reachableFrom(h, h.spawn.x, h.spawn.y);
      expect(reaches(r, h.exit.x, h.exit.y)).toBe(true);
      for (const f of h.fish) expect(reaches(r, f.x, f.y), `fish ${f.x},${f.y}`).toBe(true);
      (raw.enemies ?? []).forEach((e: { speed: number }, i: number) => expect(h.enemies[i]!.speed).toBeCloseTo(e.speed * HARD_SPEED));
      expect(variantLevel(raw, null)).toBe(raw);
    });
});

describe('level list', () => {
  it('every level in LEVELS has a file', () => {
    const files = readdirSync(dir);
    for (const k of [...LEVELS, ...SECRET_LEVELS.map((s) => s.key)]) expect(files).toContain(`${k}.json`);
  });
});

for (const key of [...LEVELS, ...SECRET_LEVELS.map((s) => s.key)]) {
  const secret = key.startsWith('secret');
  describe(`${key} is beatable and consistent`, () => {
    const level = load(`${key}.json`);
    const fishCells = [
      ...level.fish.map((f) => [f.x, f.y] as const),
      ...level.breakables.filter((b) => b.contains === 'fish').map((b) => [b.x, b.y] as const),
    ];
    const hazardAt = (x: number, y: number) => level.hazards.some((h) => h.x === x && h.y === y);

    it('the exit is reachable from the spawn', () => {
      expect(reaches(reachableFrom(level, level.spawn.x, level.spawn.y), level.exit.x, level.exit.y)).toBe(true);
    });

    it('enough fish are reachable to open the exit', () => {
      const r = reachableFrom(level, level.spawn.x, level.spawn.y);
      const unreachable = fishCells.filter(([x, y]) => !reaches(r, x, y));
      expect(fishCells.length - unreachable.length).toBeGreaterThanOrEqual(level.exit.requires);
      expect(unreachable, 'every fish should be reachable').toEqual([]);
    });

    it('no soft-lock: from every checkpoint the exit and all fish are still reachable', () => {
      // Levers stay pulled after a respawn: those reachable from the spawn may already be down.
      const pulled = pulledLevers(level, level.spawn.x, level.spawn.y);
      for (const cp of level.checkpoints) {
        const r = reachableFrom(level, cp.x, cp.y, pulled);
        expect(reaches(r, level.exit.x, level.exit.y), `checkpoint ${cp.x},${cp.y}`).toBe(true);
        for (const [x, y] of fishCells) expect(reaches(r, x, y), `fish ${x},${y} from checkpoint`).toBe(true);
      }
    });

    it('with a tide, the spawn and checkpoints stay above the flooded ground', () => {
      if (!level.tide) return;
      for (const p of [level.spawn, ...level.checkpoints]) expect(heightAt(level, p.x, p.y), `${p.x},${p.y}`).toBeGreaterThan(1);
    });

    it('has a secret bell, reachable and off the hazards (secret levels: none)', () => {
      if (secret) return expect(level.bell).toBeNull();
      expect(level.bell, 'every shipped level hides a bell').not.toBeNull();
      const b = level.bell!;
      expect(reaches(reachableFrom(level, level.spawn.x, level.spawn.y), b.x, b.y)).toBe(true);
      expect(hazardAt(b.x, b.y)).toBe(false);
      expect([level.spawn, level.exit].some((p) => p.x === b.x && p.y === b.y)).toBe(false);
    });

    it('spawn, checkpoints, exit and fish are not on hazards', () => {
      for (const p of [level.spawn, level.exit, ...level.checkpoints]) expect(hazardAt(p.x, p.y)).toBe(false);
      for (const [x, y] of fishCells) expect(hazardAt(x, y)).toBe(false);
    });

    it('roomba paths stay on flat, solid ground', () => {
      for (const e of level.enemies) {
        const h0 = heightAt(level, e.path[0]![0], e.path[0]![1]);
        for (let s = 1; s < e.path.length; s++) {
          const [ax, ay] = e.path[s - 1]!;
          const [bx, by] = e.path[s]!;
          const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
          for (let k = 0; k <= n; k++) {
            const x = Math.floor(ax + ((bx - ax) * k) / n + 0.5);
            const y = Math.floor(ay + ((by - ay) * k) / n + 0.5);
            expect(heightAt(level, x, y), `roomba path cell ${x},${y}`).toBe(h0);
          }
        }
      }
    });

    it('par time is achievable but not free: between 1.5× and 2× + 10 s of the optimistic route estimate', () => {
      // Par rule used for the shipped levels: 2 × estimate + 5 s, rounded up to 5 s.
      const est = routeEstimate(level);
      expect(Number.isFinite(est)).toBe(true);
      expect(level.par, 'level needs a par time').not.toBeNull();
      expect(level.par!).toBeGreaterThanOrEqual(est * 1.5);
      expect(level.par!).toBeLessThanOrEqual(est * 2 + 10);
    });

    it('moving platforms never pass through terrain', () => {
      level.platforms.forEach((p, i) => {
        for (const c of platformCells(level, i))
          expect(heightAt(level, c.x, c.y), `platform ${i} over ${c.x},${c.y}`).toBeLessThanOrEqual(p.z - 1);
      });
    });
  });
}
