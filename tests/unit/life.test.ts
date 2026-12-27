import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LEVELS, STEP, WORLD_SIZE } from '../../src/config';
import { makeCat, NO_INPUT, updateCat } from '../../src/core/cat';
import { CHASE_RANGE, FROG_FREEZE, hearMeow, LURE_TIME, makeBrain, stepBrain, type EnemySense } from '../../src/core/enemyAI';
import { favourDone, FRIEND_IDS, FRIENDS } from '../../src/core/friends';
import { getLang, setLang, t, type MsgKey } from '../../src/core/i18n';
import { hearsMeow, MEOW_RANGE } from '../../src/core/meow';
import { GLIDE_FALL, POWER_TIME, stepPower } from '../../src/core/powers';
import { printSpots } from '../../src/core/prints';
import { mirrorLevel } from '../../src/core/variants';
import { makeVase, pushVase, stepVase, VASE_BACK, VASE_HOME, type Vase, type VaseEvent } from '../../src/core/vases';
import { CollisionWorld } from '../../src/core/world';
import { addYarn, eraseAt, newLevel, normalize, toggle, toJSON } from '../../src/editor/model';
import { pulledLevers, reachableFrom, reaches } from '../../src/level/graph';
import { heightAt, LevelError, parseLevel, type Level } from '../../src/level/loader';
import { POWER_KINDS, type LevelData } from '../../src/level/schema';

const raw = (key: string) => JSON.parse(readFileSync(join(__dirname, `../../public/levels/${key}.json`), 'utf8')) as LevelData;
const levels = LEVELS.map((key, i) => ({ key, world: Math.floor(i / WORLD_SIZE), level: parseLevel(raw(key)) }));

/** Runs a vase until something happens. */
function settle(v: Vase, held = false, free = true, max = 40): VaseEvent | null {
  for (let time = 0; time < max; time += STEP) {
    const ev = stepVase(v, STEP, held, free);
    if (ev) return ev;
  }
  return null;
}
const ground = (top: number, blocked = false) => () => ({ top, blocked });

describe('vases', () => {
  it('slides one cell away from the paw and stays standing', () => {
    const v = makeVase(2.5, 2.5, 1);
    expect(pushVase(v, 1.8, 2.4, ground(1))).toBe(true);
    expect(settle(v)).toBe('landed');
    expect(v).toMatchObject({ x: 3.5, y: 2.5, z: 1, mode: 'rest' });
  });
  it('a wall stops it', () => {
    const v = makeVase(2.5, 2.5, 1);
    expect(pushVase(v, 2.5, 3.2, ground(1, true))).toBe(false);
    expect(v.mode).toBe('rest');
  });
  it('breaks a storey below, splashes in the water, and comes back', () => {
    for (const [top, ev] of [[1, 'smash'], [0, 'splash']] as const) {
      const v = makeVase(2.5, 2.5, 3);
      pushVase(v, 2.5, 1.8, ground(top));
      expect(settle(v)).toBe(ev);
      expect(v).toMatchObject({ x: 2.5, y: 3.5, z: top, mode: 'gone' });
      expect(settle(v, false, false, VASE_BACK + 1)).toBeNull(); // the cat stands in its place
      expect(settle(v)).toBe('back');
      expect(v).toMatchObject({ x: 2.5, y: 2.5, z: 3, mode: 'rest' });
    }
  });
  it('left lying around it goes home, unless a plate needs it', () => {
    const v = makeVase(2.5, 2.5, 1);
    pushVase(v, 1.5, 2.5, ground(1));
    settle(v);
    expect(settle(v, true, true, VASE_HOME + 5)).toBeNull();
    expect(settle(v)).toBe('back');
  });
});

describe('meow', () => {
  const flat = (catX: number, catY: number): EnemySense => ({ catX, catY, catZ: 1, groundZ: 1, heightAt: () => 1 });
  const run = (b: ReturnType<typeof makeBrain>, s: EnemySense, seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) stepBrain(b, STEP, s);
  };
  it('is heard within its range, on the same storey', () => {
    const at = { x: 0, y: 0, z: 1 };
    expect(hearsMeow(at, { x: MEOW_RANGE - 0.1, y: 0, z: 1 })).toBe(true);
    expect(hearsMeow(at, { x: MEOW_RANGE + 0.1, y: 0, z: 1 })).toBe(false);
    expect(hearsMeow(at, { x: 1, y: 0, z: 5 })).toBe(false);
  });
  for (const type of ['granchio', 'gatto'] as const)
    it(`${type}: goes and looks without noticing the cat, then walks back to its round`, () => {
      const b = makeBrain(type, [[5, 5], [9, 5]], 1.2, 1);
      expect(hearMeow(b, 5.5, 6.4)).toBe(true);
      const near = flat(b.x + CHASE_RANGE / 2, b.y);
      run(b, near, 1.5);
      expect(b.mode).toBe('lured');
      expect(Math.hypot(b.x - 5.5, b.y - 6.4)).toBeLessThan(0.3);
      run(b, flat(50, 50), LURE_TIME + 2);
      expect(b.mode).toBe('patrol');
      expect(b.y).toBeCloseTo(5.5);
    });
  it('does not call off a chase', () => {
    const b = makeBrain('granchio', [[5, 5], [9, 5]], 1.2, 1);
    b.mode = 'chase';
    expect(hearMeow(b, 1, 1)).toBe(false);
    expect(b.mode).toBe('chase');
  });
  it('hedgehogs curl up, frogs sit still', () => {
    const hog = makeBrain('riccio', [[5, 5], [9, 5]], 1.2, 1);
    expect(hearMeow(hog, 5, 5)).toBe(true);
    run(hog, flat(50, 50), 1);
    expect(hog.mode).toBe('curl');
    const frog = makeBrain('rana', [[5, 5], [9, 5]], 1.2, 1);
    expect(hearMeow(frog, 5, 5)).toBe(true);
    run(frog, flat(50, 50), FROG_FREEZE - 0.1);
    expect([frog.mode, frog.x]).toEqual(['rest', 5.5]);
  });
});

describe('powers', () => {
  it('last their time and tick at the end', () => {
    const p = { kind: 'ombra' as const, left: POWER_TIME.ombra };
    const seen: string[] = [];
    let time = 0;
    for (; !seen.includes('over') && time < 60; time += STEP) {
      const e = stepPower(p, STEP);
      if (e) seen.push(e);
    }
    expect(time).toBeCloseTo(POWER_TIME.ombra, 1);
    expect(seen).toEqual(['tick', 'tick', 'tick', 'over']);
  });
  it('the feather slows the fall only while jump is held', () => {
    const world = new CollisionWorld([[1]]);
    const fall = (jumpHeld: boolean) => {
      const cat = makeCat(0.5, 0.5, 40);
      for (let i = 0; i < 60; i++) updateCat(cat, { ...NO_INPUT, jumpHeld }, STEP, world, { surface: { accel: 1, friction: 1, speed: 1 }, pushX: 0, pushY: 0, glide: GLIDE_FALL });
      return cat.body.vz;
    };
    expect(fall(true)).toBeCloseTo(-GLIDE_FALL);
    expect(fall(false)).toBeLessThan(-GLIDE_FALL * 2);
  });
});

describe('friends', () => {
  afterEach(() => setLang('it'));
  it('each lives in one level, the one it says', () => {
    const found = levels.filter((l) => l.level.friend).map((l) => [l.level.friend!.id, l.key]);
    expect(found).toEqual(FRIEND_IDS.map((id) => [id, FRIENDS[id].level]));
  });
  it('two per world', () => {
    for (let w = 0; w < 5; w++) expect(levels.filter((l) => l.world === w && l.level.friend).length, `world ${w + 1}`).toBe(2);
  });
  it('has all its words in both languages', () => {
    for (const lang of ['it', 'en'] as const) {
      setLang(lang);
      expect(getLang()).toBe(lang);
      for (const id of FRIEND_IDS) for (const k of ['name', 'ask', 'thanks', 'bye']) expect(t(`friend.${id}.${k}` as MsgKey).length).toBeGreaterThan(2);
    }
  });
  it('knows when the favour is done', () => {
    const f = { called: false, item: false, knocked: 1 };
    expect(favourDone({ want: 'miao' }, f)).toBe(false);
    expect(favourDone({ want: 'miao' }, { ...f, called: true })).toBe(true);
    expect(favourDone({ want: 'oggetto' }, { ...f, item: true })).toBe(true);
    expect(favourDone({ want: 'nemici', n: 2 }, f)).toBe(false);
    expect(favourDone({ want: 'nemici' }, f)).toBe(true);
  });
});

/** Cells where something of the level already is. */
function busy(l: Level): Set<string> {
  const out = new Set<string>();
  const add = (x: number, y: number) => out.add(`${x},${y}`);
  for (const p of [l.spawn, l.exit, ...l.fish, ...l.checkpoints, ...l.breakables, ...l.hazards, ...l.cushions, ...l.crumbles, ...l.switches, ...l.plates, ...printSpots(l)]) add(p.x, p.y);
  if (l.bell) add(l.bell.x, l.bell.y);
  for (const b of l.boxes) for (const [x, y] of [b.a, b.b]) add(x, y);
  for (const s of [...l.switches, ...l.plates]) for (const [x, y] of [...s.bridge, ...s.gate]) add(x, y);
  return out;
}

describe('what was added to the levels', () => {
  it('the power of each world, in three levels at least', () => {
    for (const { key, world, level } of levels) for (const p of level.powers) expect(p.kind, key).toBe(POWER_KINDS[world]);
    for (let w = 0; w < 5; w++) expect(levels.filter((l) => l.world === w && l.level.powers.length).length).toBeGreaterThanOrEqual(3);
  });
  for (const { key, level } of levels) {
    const things = [...level.vases, ...level.powers, ...(level.friend ? [level.friend] : []), ...(level.friend?.at ? [{ x: level.friend.at[0], y: level.friend.at[1] }] : [])];
    if (!things.length) continue;
    it(`${key}: on free ground the cat can reach`, () => {
      const taken = busy(level);
      const reach = reachableFrom(level, level.spawn.x, level.spawn.y);
      for (const p of things) {
        expect(taken.has(`${p.x},${p.y}`), `${p.x},${p.y} is free`).toBe(false);
        expect(reaches(reach, p.x, p.y), `${p.x},${p.y} can be reached`).toBe(true);
        taken.add(`${p.x},${p.y}`);
      }
    });
    it(`${key}: vases have somewhere to fall or a plate to press`, () => {
      for (const v of level.vases) {
        const z = heightAt(level, v.x, v.y);
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [v.x + dx!, v.y + dy!] as const);
        const falls = near.some(([x, y]) => heightAt(level, x, y) > 0 && heightAt(level, x, y) < z);
        const plate = level.plates.some((p) => (p.x === v.x || p.y === v.y) && Math.abs(p.x - v.x) + Math.abs(p.y - v.y) <= 2 && heightAt(level, p.x, p.y) === z);
        expect(falls || plate, `vase ${v.x},${v.y}`).toBe(true);
      }
    });
    const f = level.friend;
    if (f?.want === 'oggetto')
      it(`${key}: from the lost thing the cat can go back to ${f.id}`, () => {
        const pulled = pulledLevers(level, level.spawn.x, level.spawn.y);
        const from = f.at ?? [level.vases.find((v) => v.contains)!.x, level.vases.find((v) => v.contains)!.y];
        expect(reaches(reachableFrom(level, from[0]!, from[1]!, pulled), f.x, f.y)).toBe(true);
      });
  }
});

describe('level format and editor', () => {
  const base = (): LevelData => ({ name: 'x', heights: [[2, 0, 0, 2], [2, 2, 1, 1]], spawn: { x: 0, y: 0 }, exit: { x: 3, y: 1, requires: 0 } });
  it('refuses what makes no sense', () => {
    const bad = (extra: object) => () => parseLevel({ ...base(), ...extra });
    expect(bad({ vases: [{ x: 1, y: 0 }] })).toThrow(LevelError);
    expect(bad({ powers: [{ x: 0, y: 1, kind: 'volo' }] })).toThrow(/kind/);
    expect(bad({ powers: [{ x: 0, y: 1, kind: 'gomitolo' }] })).toThrow(/cells/);
    expect(bad({ friend: { x: 0, y: 1, id: 'nessuno', want: 'miao' } })).toThrow(/friend.id/);
    expect(bad({ friend: { x: 0, y: 1, id: 'miele', want: 'oggetto', thing: 'stella' } })).toThrow(/friend.at/);
    expect(bad({ friend: { x: 0, y: 1, id: 'miele', want: 'nemici' } })).toThrow(/enemies/);
  });
  it('levels without any of it still load', () => {
    expect(parseLevel(base())).toMatchObject({ vases: [], powers: [], friend: null });
  });
  it('mirrors friends, vases and yarn', () => {
    const m = mirrorLevel(raw('level16'));
    expect(m.powers![0]!.cells).toEqual([[10, 9], [9, 9], [8, 9], [7, 9]]);
    expect(m.friend!.x).toBe(16 - raw('level16').friend!.x);
    expect(mirrorLevel(m)).toEqual(raw('level16'));
  });
  it('the editor keeps, adds and removes them', () => {
    for (const key of ['level4', 'level16']) {
      const l = raw(key);
      const out = toJSON(normalize(l));
      expect([out.vases, out.powers, out.friend]).toEqual([l.vases, l.powers, l.friend]);
    }
    const l = newLevel(8, 6);
    toggle(l, 'vase', 2, 2);
    toggle(l, 'erba', 3, 3);
    toggle(l, 'piuma', 3, 3); // replaces the other power
    l.heights[4]![3] = 0;
    l.heights[4]![4] = 0;
    expect(addYarn(l, [2, 4], [5, 4])).toBe(true);
    expect(addYarn(l, [2, 4], [3, 3])).toBe(false);
    expect(toJSON(l)).toMatchObject({ vases: [{ x: 2, y: 2 }], powers: [{ x: 3, y: 3, kind: 'piuma' }, { x: 2, y: 4, kind: 'gomitolo', cells: [[3, 4], [4, 4]] }] });
    expect(() => parseLevel(toJSON(l))).not.toThrow();
    eraseAt(l, 2, 2);
    eraseAt(l, 4, 4);
    expect(toJSON(l).vases).toBeUndefined();
    expect(toJSON(l).powers).toEqual([{ x: 3, y: 3, kind: 'piuma' }]);
  });
});
