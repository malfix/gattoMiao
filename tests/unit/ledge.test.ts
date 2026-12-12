import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { LEDGE_REACH, ledgeAhead, makeCat, NO_INPUT, placeCat, updateCat, type CatInput } from '../../src/core/cat';
import { CollisionWorld } from '../../src/core/world';

const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });
/** Floor h1 for x < 5, a wall of height `wall` from x = 5. */
const world = (wall: number) => new CollisionWorld(Array.from({ length: 10 }, () => Array.from({ length: 10 }, (_, x) => (x < 5 ? 1 : wall))));
const east = { moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 };

describe('ledge grab', () => {
  it('pulls the cat up when its feet are just below the top of the wall it hits', () => {
    const w = world(3);
    const c = makeCat(4.6, 5.5, 1);
    c.lastGroundZ = 1;
    // In the air against the wall, feet 0.2 below its top (h3), falling.
    placeCat(c, 4.76, 5.5, 3 - 0.2);
    c.lastGroundZ = 1;
    c.body.vz = -1;
    c.body.vx = 4;
    const ev = updateCat(c, input(east), STEP, w);
    expect(ev.grabbed).toBe(true);
    expect(c.body.z).toBe(3);
    expect(c.body.x).toBeGreaterThan(5);
    expect(c.body.grounded).toBe(true);
  });

  it('does not reach further than LEDGE_REACH', () => {
    const w = world(3);
    const c = makeCat(4.76, 5.5, 3 - LEDGE_REACH - 0.05);
    c.lastGroundZ = 1;
    c.body.vz = -1;
    c.body.vx = 4;
    expect(updateCat(c, input(east), STEP, w).grabbed).toBe(false);
  });

  it('never climbs more than 2 above the last ground (walls of +3 stay walls)', () => {
    const w = world(4);
    const c = makeCat(4.76, 5.5, 3.85);
    c.lastGroundZ = 1;
    c.body.vz = -0.5;
    c.body.vx = 4;
    expect(updateCat(c, input(east), STEP, w).grabbed).toBe(false);
  });

  it('a single jump still cannot get onto +2 (only the double jump can)', () => {
    const w = world(3);
    const c = makeCat(3.5, 5.5, 1);
    for (let i = 0; i < 12; i++) updateCat(c, NO_INPUT, STEP, w);
    let grabbed = false;
    for (let i = 0; i < 180; i++) grabbed = updateCat(c, input({ ...east, jumpPressed: i === 0, jumpHeld: true }), STEP, w).grabbed || grabbed;
    expect(grabbed).toBe(false);
    expect(c.body.z).toBeLessThan(3);
  });
});

describe('ledge indicator', () => {
  it('shows the ledge ahead, reachable while the double jump is left', () => {
    const w = world(3);
    const c = makeCat(4.2, 5.5, 1.6);
    c.facingX = 1;
    c.facingY = 0;
    c.lastGroundZ = 1;
    c.jumps = 1;
    c.body.vz = 0;
    expect(ledgeAhead(c, w)).toMatchObject({ cx: 5, top: 3, reachable: true });
    c.jumps = 2; // double jump spent: 1.6 + 0.3 < 3
    expect(ledgeAhead(c, w)!.reachable).toBe(false);
    c.body.grounded = true;
    expect(ledgeAhead(c, w)).toBeNull();
  });
});
