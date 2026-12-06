import { describe, expect, it } from 'vitest';
import { makePatrol, patrolPosition, stepPatrol } from '../../src/core/patrol';

describe('patrol', () => {
  it('starts at the first waypoint', () => {
    expect(patrolPosition(makePatrol([[1, 2], [5, 2]], 1))).toEqual({ x: 1, y: 2 });
  });

  it('moves at constant speed along the path', () => {
    const p = makePatrol([[0, 0], [4, 0]], 2);
    expect(stepPatrol(p, 1)).toEqual({ x: 2, y: 0 });
  });

  it('bounces back at the end (ping-pong)', () => {
    const p = makePatrol([[0, 0], [4, 0]], 2);
    stepPatrol(p, 2.5); // 5 units: reaches 4, back 1
    expect(patrolPosition(p).x).toBeCloseTo(3);
    expect(p.dir).toBe(-1);
    stepPatrol(p, 2); // 4 back: reaches 0 after 3, forward 1
    expect(patrolPosition(p).x).toBeCloseTo(1);
    expect(p.dir).toBe(1);
  });

  it('follows multi-segment paths around corners', () => {
    const p = makePatrol([[0, 0], [2, 0], [2, 3]], 1);
    expect(p.length).toBe(5);
    stepPatrol(p, 3);
    expect(patrolPosition(p)).toEqual({ x: 2, y: 1 });
  });

  it('holds still at each end when a wait is set (also at the start)', () => {
    const p = makePatrol([[0, 0], [4, 0]], 2, 1);
    expect(stepPatrol(p, 0.5)).toEqual({ x: 0, y: 0 }); // holding at start
    expect(stepPatrol(p, 1)).toEqual({ x: 1, y: 0 }); // 0.5 s hold left, then 0.5 s moving
    stepPatrol(p, 2); // reaches the end and stops there
    expect(patrolPosition(p).x).toBe(4);
    expect(p.dir).toBe(-1);
    stepPatrol(p, 0.9);
    expect(patrolPosition(p).x).toBe(4);
    stepPatrol(p, 0.6); // 0.1 hold + 0.5 moving back
    expect(patrolPosition(p).x).toBeCloseTo(3);
  });
});
