/**
 * Ghost of the best run: the cat's path sampled at a fixed rate of play time, replayed as a
 * see-through cat next to the player. Pure: recording, sampling and (de)serialisation.
 */

/** Samples per second of play time. */
export const GHOST_RATE = 20;
/** Longest run kept, seconds (longer runs are not saved: they would not beat the best anyway). */
export const GHOST_MAX_SECONDS = 600;

export interface Ghost {
  /** Play time of the run, seconds. */
  time: number;
  /** x, y, z per sample, flattened. */
  points: number[];
}

/** Records positions; call `sample` every fixed step with the level play time. */
export class GhostRecorder {
  private points: number[] = [];

  sample(t: number, x: number, y: number, z: number): void {
    const n = this.points.length / 3;
    if (t * GHOST_RATE < n || n >= GHOST_MAX_SECONDS * GHOST_RATE) return;
    this.points.push(x, y, z);
  }

  finish(time: number): Ghost {
    return { time, points: this.points.slice() };
  }
}

/** Position of the ghost at play time t (linear between samples; holds the last one at the end). */
export function ghostAt(g: Ghost, t: number): { x: number; y: number; z: number; done: boolean } | null {
  const n = g.points.length / 3;
  if (n === 0) return null;
  const f = Math.max(0, t * GHOST_RATE);
  const i = Math.min(n - 1, Math.floor(f));
  const j = Math.min(n - 1, i + 1);
  const k = Math.min(1, f - i);
  const p = g.points;
  return {
    x: p[i * 3]! + (p[j * 3]! - p[i * 3]!) * k,
    y: p[i * 3 + 1]! + (p[j * 3 + 1]! - p[i * 3 + 1]!) * k,
    z: p[i * 3 + 2]! + (p[j * 3 + 2]! - p[i * 3 + 2]!) * k,
    done: f >= n - 1,
  };
}

/** Compact text form: time, then coordinates in hundredths of a tile. */
export function serializeGhost(g: Ghost): string {
  return JSON.stringify({ t: Math.round(g.time * 1000) / 1000, p: g.points.map((v) => Math.round(v * 100)) });
}

export function parseGhost(raw: string | null | undefined): Ghost | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as { t?: unknown; p?: unknown };
    if (typeof d.t !== 'number' || !(d.t > 0) || !Array.isArray(d.p) || d.p.length % 3 !== 0) return null;
    if (!d.p.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
    return { time: d.t, points: (d.p as number[]).map((v) => v / 100) };
  } catch {
    return null;
  }
}
