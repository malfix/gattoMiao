import { describe, expect, it } from 'vitest';
import { AIM_TIME, BOSS_HP, bossHurts, bossVulnerable, circleTime, DIVE_TIME, FLY_HEIGHT, hitBoss, makeBoss, SOAR, STONE_FALL, stepBoss, stoneHits, type Boss } from '../../src/core/boss';

const DT = 1 / 120;
const sense = { catX: 6, catY: 7, groundAt: () => 1 };
const run = (b: Boss, s: number, cat = sense) => {
  const landed = [];
  let slammed = false;
  for (let t = 0; t < s; t += DT) {
    const ev = stepBoss(b, DT, cat);
    landed.push(...ev.landed);
    slammed ||= ev.slammed;
  }
  return { landed, slammed };
};

describe('seagull boss', () => {
  it('circles high (out of reach), dropping stones where the cat stands', () => {
    const b = makeBoss(6, 6, 3, 1);
    const { landed } = run(b, circleTime(BOSS_HP) - 0.1);
    expect(b.phase).toBe('circle');
    expect(Math.abs(b.z - (1 + FLY_HEIGHT))).toBeLessThanOrEqual(SOAR + 1e-9);
    expect(bossHurts(b, b.x, b.y, 1)).toBe(false);
    expect(landed.length).toBeGreaterThan(0);
    expect(landed[0]).toMatchObject({ x: 6, y: 7, groundZ: 1 });
    expect(stoneHits(landed[0]!, 6.2, 7, 1)).toBe(true);
    expect(stoneHits(landed[0]!, 7, 7, 1)).toBe(false);
  });

  it('aims at the cat, dives, then stands dazed (the only moment it can be hit)', () => {
    const b = makeBoss(6, 6, 3, 1);
    run(b, circleTime(BOSS_HP) + 0.01);
    expect(b.phase).toBe('aim');
    expect(hitBoss(b)).toBe(false);
    run(b, AIM_TIME, { ...sense, catX: 4, catY: 5 });
    expect(b.phase).toBe('dive');
    const { slammed } = run(b, DIVE_TIME + 0.01, { ...sense, catX: 9, catY: 9 });
    expect(slammed).toBe(true);
    expect(b.phase).toBe('dazed');
    expect([b.x, b.y, b.z]).toEqual([4, 5, 1]); // locked on where the cat was when the aim ended
    expect(bossVulnerable(b)).toBe(true);
    expect(bossHurts(b, 4, 5, 1)).toBe(false); // standing next to it is safe
  });

  it('three hits bring it down; it gets faster each time', () => {
    const b = makeBoss(6, 6, 3, 1);
    const toDazed = () => {
      for (let i = 0; i < 4000 && b.phase !== 'dazed'; i++) stepBoss(b, DT, sense);
    };
    const times: number[] = [];
    for (let hit = 0; hit < BOSS_HP; hit++) {
      toDazed();
      times.push(b.timer);
      const down = hitBoss(b);
      expect(down).toBe(hit === BOSS_HP - 1);
    }
    expect(b.phase).toBe('down');
    expect(b.hp).toBe(0);
    expect(times[0]!).toBeGreaterThan(times[2]!);
    expect(b.stones).toEqual([]);
  });

  it('stones take STONE_FALL seconds to land', () => {
    const b = makeBoss(6, 6, 3, 1);
    b.stones.push({ x: 1, y: 1, groundZ: 1, t: STONE_FALL });
    expect(run(b, STONE_FALL - 0.05).landed.some((s) => s.x === 1)).toBe(false);
    expect(run(b, 0.1).landed.some((s) => s.x === 1)).toBe(true);
  });
});

describe('seagull flight', () => {
  it('moves continuously: no jumps between steps, phases included', () => {
    const b = makeBoss(6, 6, 3, 1);
    let prev = [b.x, b.y, b.z];
    let maxStep = 0;
    for (let i = 0; i < 120 * 20; i++) {
      stepBoss(b, DT, sense);
      if (b.phase === 'dazed') hitBoss(b);
      const cur = [b.x, b.y, b.z];
      maxStep = Math.max(maxStep, Math.hypot(cur[0]! - prev[0]!, cur[1]! - prev[1]!, cur[2]! - prev[2]!));
      prev = cur;
    }
    // The dive is the fastest move: a few tiles in half a second, well under 0.2 per 1/120 s step.
    expect(maxStep).toBeLessThan(0.2);
  });

  it('winds up (climbs) while aiming, then drops slowly before plunging', () => {
    const b = makeBoss(6, 6, 3, 1);
    run(b, circleTime(BOSS_HP) + 0.01);
    const z0 = b.z;
    run(b, AIM_TIME - 0.02);
    expect(b.phase).toBe('aim');
    expect(b.z).toBeGreaterThan(z0 + 0.5);
    run(b, 0.03);
    expect(b.phase).toBe('dive');
    const top = b.z;
    run(b, DIVE_TIME / 2);
    // Halfway through the dive it has lost well under half its height.
    expect(top - b.z).toBeLessThan((top - 1) / 2);
  });
});

describe('seagull last phase', () => {
  it('with one hp left it dives twice in a row, crying out at each aim', () => {
    const b = makeBoss(6, 6, 3, 1);
    b.hp = 1;
    b.timer = 0.01;
    let aims = 0;
    let slams = 0;
    for (let i = 0; i < 2400 && b.phase !== 'dazed'; i++) {
      const ev = stepBoss(b, DT, sense);
      if (ev.aimed) aims++;
      if (ev.slammed) slams++;
    }
    expect(b.phase).toBe('dazed');
    expect(aims).toBe(2);
    expect(slams).toBe(2);
  });
});
