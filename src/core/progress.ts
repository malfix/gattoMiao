/**
 * Saved progress across sessions: which levels are completed and the best results per level.
 * Pure logic, no Phaser / storage access.
 */

export interface LevelRecord {
  /** Most fish collected in one completion. */
  bestFish: number;
  /** Fastest completion in seconds of play time. */
  bestTime: number;
}

export interface Progress {
  /** Completed levels only. */
  levels: Record<string, LevelRecord>;
}

export interface Completion {
  fish: number;
  time: number;
}

export interface CompletionResult {
  progress: Progress;
  /** First time this level is completed. */
  firstClear: boolean;
  newBestFish: boolean;
  newBestTime: boolean;
}

export const emptyProgress = (): Progress => ({ levels: {} });

export const isCompleted = (p: Progress, key: string): boolean => key in p.levels;

/** The first level is always open; every other one opens once the previous one is completed. */
export function isUnlocked(p: Progress, levels: readonly string[], key: string): boolean {
  const i = levels.indexOf(key);
  if (i < 0) return false;
  return i === 0 || isCompleted(p, levels[i - 1]!);
}

/** Records a completion; returns a new Progress (the input is not changed). */
export function recordCompletion(p: Progress, key: string, c: Completion): CompletionResult {
  const prev = p.levels[key];
  const fish = Math.max(0, Math.floor(c.fish));
  const time = Math.max(0, c.time);
  const rec: LevelRecord = prev
    ? { bestFish: Math.max(prev.bestFish, fish), bestTime: Math.min(prev.bestTime, time) }
    : { bestFish: fish, bestTime: time };
  return {
    progress: { levels: { ...p.levels, [key]: rec } },
    firstClear: !prev,
    newBestFish: !!prev && fish > prev.bestFish,
    newBestTime: !!prev && time < prev.bestTime,
  };
}

/** Formats seconds as m:ss.t */
export function formatTime(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Parses stored progress; malformed entries are dropped, unreadable data gives empty progress. */
export function parseProgress(raw: string | null | undefined): Progress {
  const out = emptyProgress();
  if (!raw) return out;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return out;
  }
  const levels = (data as { levels?: unknown } | null)?.levels;
  if (!levels || typeof levels !== 'object' || Array.isArray(levels)) return out;
  for (const [key, v] of Object.entries(levels)) {
    const r = v as Partial<LevelRecord> | null;
    if (r && isNum(r.bestFish) && isNum(r.bestTime)) out.levels[key] = { bestFish: Math.floor(r.bestFish), bestTime: r.bestTime };
  }
  return out;
}

export const serializeProgress = (p: Progress): string => JSON.stringify(p);
