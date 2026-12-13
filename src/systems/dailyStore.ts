import { storage } from './storage';

const KEY = 'gattoMiao.daily';
/** Days kept (older records are dropped). */
const KEEP = 60;

type Records = Record<string, number>;
const load = (): Records => {
  try {
    const d = JSON.parse(storage.get(KEY) ?? '{}') as unknown;
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Records) : {};
  } catch {
    return {};
  }
};

/** Best time per daily challenge (by date), in localStorage. */
export const dailyStore = {
  best(date: string): number | null {
    const v = load()[date];
    return typeof v === 'number' ? v : null;
  },
  /** Records a completion; returns true if it is a new best for that day. */
  complete(date: string, time: number): boolean {
    const all = load();
    const old = all[date];
    if (typeof old === 'number' && old <= time) return false;
    all[date] = time;
    const keep = Object.keys(all).sort().slice(-KEEP);
    storage.set(KEY, JSON.stringify(Object.fromEntries(keep.map((k) => [k, all[k]]))));
    return true;
  },
  /** Days with a completed challenge. */
  days(): number {
    return Object.keys(load()).length;
  },
  /** Dates of the completed challenges (kept ones). */
  dates(): Set<string> {
    return new Set(Object.keys(load()));
  },
};

/** Game level key of a daily challenge. */
export const dailyKey = (date: string) => `daily:${date}`;
export const dailyDateOf = (levelKey: string): string | null => (levelKey.startsWith('daily:') ? levelKey.slice(6) : null);
