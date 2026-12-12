/** Lifetime counters shown on the statistics screen. Pure: parsing and adding. */
export interface Stats {
  /** Seconds of active play (pauses excluded). */
  playTime: number;
  fish: number;
  livesLost: number;
  enemies: number;
  crates: number;
  jumps: number;
  levelsCompleted: number;
  gameOvers: number;
}

export const STAT_KEYS = ['playTime', 'fish', 'livesLost', 'enemies', 'crates', 'jumps', 'levelsCompleted', 'gameOvers'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

export const emptyStats = (): Stats => ({ playTime: 0, fish: 0, livesLost: 0, enemies: 0, crates: 0, jumps: 0, levelsCompleted: 0, gameOvers: 0 });

export function addStat(s: Stats, key: StatKey, n = 1): void {
  s[key] = Math.max(0, s[key] + n);
}

export function parseStats(raw: string | null | undefined): Stats {
  const out = emptyStats();
  if (!raw) return out;
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    for (const k of STAT_KEYS) {
      const v = d[k];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
    }
  } catch {
    // unreadable: start over
  }
  return out;
}

/** "1 h 02 min" / "3 min 05 s" / "42 s". */
export function formatDuration(seconds: number): string {
  const s = Math.floor(Math.max(0, seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${s} s`;
}
