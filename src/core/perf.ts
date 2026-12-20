/**
 * Frame-rate watch, pure: fed one FPS sample per second of play, it reports once when the game
 * runs persistently slow (to suggest low quality) and once a coarse FPS bucket for the anonymous
 * statistics (how fast the game runs on players' devices).
 */

/** Samples ignored at the start of a level (loading, shader warm-up). */
export const PERF_WARMUP = 5;
/** Samples in the window judged for "slow". */
export const PERF_WINDOW = 10;
/** Median FPS below this over a full window counts as slow. */
export const SLOW_FPS = 40;
/** Samples (after warm-up) before the FPS bucket is reported. */
export const REPORT_AFTER = 20;

export interface PerfWatch {
  seen: number;
  window: number[];
  all: number[];
  slowReported: boolean;
  bucketReported: boolean;
}

export const makePerfWatch = (): PerfWatch => ({ seen: 0, window: [], all: [], slowReported: false, bucketReported: false });

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Coarse FPS bucket for the statistics: '60', '45', '30', '20' or 'lt20'. */
export function fpsBucket(fps: number): string {
  if (fps >= 55) return '60';
  if (fps >= 40) return '45';
  if (fps >= 27) return '30';
  if (fps >= 18) return '20';
  return 'lt20';
}

export interface PerfEvents {
  /** First time a full window has a median below SLOW_FPS. */
  slow: boolean;
  /** The median FPS bucket, once, after REPORT_AFTER samples. */
  bucket: string | null;
}

/** Adds one FPS sample (one per second of play, not while hidden or paused). */
export function samplePerf(w: PerfWatch, fps: number): PerfEvents {
  const out: PerfEvents = { slow: false, bucket: null };
  w.seen++;
  if (w.seen <= PERF_WARMUP || !Number.isFinite(fps) || fps <= 0) return out;
  w.window.push(fps);
  if (w.window.length > PERF_WINDOW) w.window.shift();
  if (w.all.length < REPORT_AFTER) w.all.push(fps);
  if (!w.slowReported && w.window.length === PERF_WINDOW && median(w.window) < SLOW_FPS) {
    w.slowReported = true;
    out.slow = true;
  }
  if (!w.bucketReported && w.all.length === REPORT_AFTER) {
    w.bucketReported = true;
    out.bucket = fpsBucket(median(w.all));
  }
  return out;
}
