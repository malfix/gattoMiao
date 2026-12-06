/**
 * Back-and-forth motion along a polyline at constant speed (ping-pong).
 * Used by roombas and moving platforms.
 */
export interface Patrol {
  points: readonly (readonly [number, number])[];
  speed: number;
  /** Distance travelled along the polyline from the first point. */
  s: number;
  dir: 1 | -1;
  length: number;
  /** Seconds to hold still at each end of the path. */
  wait: number;
  /** Remaining hold time at the current end. */
  holding: number;
}

export function makePatrol(points: readonly (readonly [number, number])[], speed: number, wait = 0): Patrol {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  }
  return { points, speed, s: 0, dir: 1, length, wait, holding: wait };
}

/** Position at distance s along the polyline. */
export function patrolPosition(p: Patrol): { x: number; y: number } {
  let rest = p.s;
  for (let i = 1; i < p.points.length; i++) {
    const [ax, ay] = p.points[i - 1]!;
    const [bx, by] = p.points[i]!;
    const seg = Math.hypot(bx - ax, by - ay);
    if (rest <= seg || i === p.points.length - 1) {
      const t = seg === 0 ? 0 : Math.min(1, rest / seg);
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
    }
    rest -= seg;
  }
  const [x, y] = p.points[0]!;
  return { x, y };
}

/** Advances by dt, holding `wait` seconds at each end, then bouncing back. Returns the new position. */
export function stepPatrol(p: Patrol, dt: number): { x: number; y: number } {
  if (p.length > 0) {
    let move = p.speed * dt;
    if (p.holding > 0) {
      const used = Math.min(p.holding, dt);
      p.holding -= used;
      move = p.speed * (dt - used);
    }
    p.s += p.dir * move;
    // Reflect at the ends (loop handles a step longer than the whole path).
    while (p.s > p.length || p.s < 0) {
      if (p.s > p.length) {
        p.s = p.wait > 0 ? p.length : 2 * p.length - p.s;
        p.dir = -1;
      } else {
        p.s = p.wait > 0 ? 0 : -p.s;
        p.dir = 1;
      }
      if (p.wait > 0) {
        p.holding = p.wait;
        break;
      }
    }
  }
  return patrolPosition(p);
}
