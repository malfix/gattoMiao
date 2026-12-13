/**
 * Daily challenge records: medals against the day's target time, and the streak of consecutive
 * days completed. Pure.
 */
export type Medal = 'oro' | 'argento' | 'bronzo';

/** Gold within the target time, silver within 1.5×, bronze for finishing at all. */
export function medalFor(time: number | null, par: number): Medal | null {
  if (time === null) return null;
  if (time <= par) return 'oro';
  if (time <= par * 1.5) return 'argento';
  return 'bronzo';
}

export const MEDAL_ICON: Record<Medal, string> = { oro: '🥇', argento: '🥈', bronzo: '🥉' };

/** The YYYY-MM-DD date `n` days before `date`. */
export function daysBefore(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(y, m - 1, d - n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/**
 * Consecutive days completed ending today — or ending yesterday, while today's challenge is still
 * open (the streak is not lost until the day is over).
 */
export function streak(done: ReadonlySet<string>, today: string): number {
  let day = done.has(today) ? today : daysBefore(today, 1);
  let n = 0;
  while (done.has(day)) {
    n++;
    day = daysBefore(day, 1);
  }
  return n;
}
