import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { box } from '../../src/core/aabb';
import { makeCat, NO_INPUT, updateCat } from '../../src/core/cat';
import { makeBrain } from '../../src/core/enemyAI';
import { bodyBox } from '../../src/core/physics';
import { landsOn, stompBounce, stompResult, STOMP_VZ, STOMP_VZ_HELD } from '../../src/core/stomp';
import { CollisionWorld } from '../../src/core/world';

/** An enemy standing on the ground at z = 1 in cell (2, 2), as Roomba.hitbox builds it. */
const enemy = box(2.18, 2.18, 1, 2.82, 2.82, 1.3);

describe('stomp', () => {
  it('counts a cat coming down on top of the enemy', () => {
    const feet = box(2.2, 2.2, 1.2, 2.6, 2.6, 1.8);
    expect(landsOn(1.4, -5, feet, enemy)).toBe(true);
  });

  it('counts a fast fall that reaches the ground in the same step', () => {
    const feet = box(2.2, 2.2, 1, 2.6, 2.6, 1.6);
    expect(landsOn(1.25, -14, feet, enemy)).toBe(true);
  });

  it('does not count walking into its side or rising through it', () => {
    const feet = box(2.2, 2.2, 1, 2.6, 2.6, 1.6);
    expect(landsOn(1, 0, feet, enemy)).toBe(false); // walking on the same ground
    expect(landsOn(1.05, 6, feet, enemy)).toBe(false); // jumping up from beside it
    expect(landsOn(1.1, -2, feet, enemy)).toBe(false); // feet were low on its side already
  });

  it('does not count a fall next to it', () => {
    const feet = box(3, 3, 1.2, 3.4, 3.4, 1.8);
    expect(landsOn(1.4, -5, feet, enemy)).toBe(false);
  });

  it('stomps crabs, frogs, rival cats and open hedgehogs, not curled ones', () => {
    expect(stompResult('granchio', makeBrain('granchio', [[1, 1], [5, 1]], 1.5, 1))).toBe('stomp');
    expect(stompResult('rana', makeBrain('rana', [[1, 1], [5, 1]], 1.5, 1))).toBe('stomp');
    expect(stompResult('gatto', makeBrain('gatto', [[1, 1], [5, 1]], 1.5, 1))).toBe('stomp');
    const hog = makeBrain('riccio', [[1, 1], [5, 1]], 1.5, 1);
    expect(stompResult('riccio', hog)).toBe('stomp');
    hog.mode = 'curl';
    expect(stompResult('riccio', hog)).toBe('spiked');
  });

  it('bounces the cat up and refunds the double jump and the air dash', () => {
    const world = new CollisionWorld(Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => 1)));
    const cat = makeCat(2.5, 2.5, 3);
    cat.jumps = 2;
    cat.airDashUsed = true;
    for (let i = 0; i < 200 && !landsOn(cat.body.z, cat.body.vz, bodyBox(cat.body), enemy); i++) {
      const prevZ = cat.body.z;
      const prevVz = cat.body.vz;
      updateCat(cat, NO_INPUT, STEP, world);
      if (landsOn(prevZ, prevVz, bodyBox(cat.body), enemy)) break;
    }
    stompBounce(cat, false);
    expect(cat.body.vz).toBe(STOMP_VZ);
    expect(cat.body.grounded).toBe(false);
    expect(cat.jumps).toBe(1);
    expect(cat.airDashUsed).toBe(false);
    stompBounce(cat, true);
    expect(cat.body.vz).toBe(STOMP_VZ_HELD);
  });
});
