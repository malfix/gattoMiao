import { storage } from './storage';

const KEY = 'gattoMiao.prints';
type Saved = Record<string, number[]>;
const load = (): Saved => {
  try {
    const d = JSON.parse(storage.get(KEY) ?? '{}') as unknown;
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Saved) : {};
  } catch {
    return {};
  }
};
let saved = load();

/** Collected paw prints per level (indices into printSpots), saved as soon as picked up. */
export const printStore = {
  has(level: string, i: number): boolean {
    return saved[level]?.includes(i) ?? false;
  },
  add(level: string, i: number): void {
    const list = saved[level] ?? [];
    if (list.includes(i)) return;
    saved = { ...saved, [level]: [...list, i] };
    storage.set(KEY, JSON.stringify(saved));
  },
  count(level?: string): number {
    if (level) return saved[level]?.length ?? 0;
    return Object.values(saved).reduce((n, l) => n + l.length, 0);
  },
};
