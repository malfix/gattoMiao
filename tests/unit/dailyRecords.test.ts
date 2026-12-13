import { describe, expect, it } from 'vitest';
import { daysBefore, medalFor, streak } from '../../src/core/dailyRecords';

describe('daily records', () => {
  it('medals against the target time', () => {
    expect(medalFor(null, 30)).toBeNull();
    expect(medalFor(29, 30)).toBe('oro');
    expect(medalFor(44, 30)).toBe('argento');
    expect(medalFor(80, 30)).toBe('bronzo');
  });
  it('counts back across months and years', () => {
    expect(daysBefore('2026-03-01', 1)).toBe('2026-02-28');
    expect(daysBefore('2027-01-01', 1)).toBe('2026-12-31');
  });
  it('streak: consecutive days to today, or to yesterday while today is open', () => {
    const done = new Set(['2026-12-10', '2026-12-11', '2026-12-12']);
    expect(streak(done, '2026-12-12')).toBe(3);
    expect(streak(done, '2026-12-13')).toBe(3); // today not played yet: still alive
    expect(streak(done, '2026-12-14')).toBe(0); // a day was skipped
    expect(streak(new Set(), '2026-12-12')).toBe(0);
  });
});
