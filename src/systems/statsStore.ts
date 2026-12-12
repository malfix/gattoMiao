import { addStat, parseStats, type StatKey, type Stats } from '../core/stats';
import { storage } from './storage';

const KEY = 'gattoMiao.stats';
let current: Stats = parseStats(storage.get(KEY));
let pending: ReturnType<typeof setTimeout> | undefined;

/** Lifetime statistics, saved to localStorage (writes batched: at most one per second). */
export const statsStore = {
  get(): Readonly<Stats> {
    return current;
  },
  add(key: StatKey, n = 1): void {
    addStat(current, key, n);
    pending ??= setTimeout(() => this.flush(), 1000);
  },
  flush(): void {
    if (pending) clearTimeout(pending);
    pending = undefined;
    storage.set(KEY, JSON.stringify(current));
  },
};
