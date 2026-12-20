import { describe, expect, it } from 'vitest';
import { fpsBucket, makePerfWatch, median, PERF_WARMUP, PERF_WINDOW, REPORT_AFTER, samplePerf } from '../../src/core/perf';

const feed = (fps: number[]) => {
  const w = makePerfWatch();
  return fps.map((f) => samplePerf(w, f));
};

describe('perf watch', () => {
  it('ignores the warm-up seconds', () => {
    const ev = feed(Array.from({ length: PERF_WARMUP + PERF_WINDOW - 1 }, () => 12));
    expect(ev.some((e) => e.slow)).toBe(false);
  });

  it('reports slow once, after a full slow window', () => {
    const ev = feed(Array.from({ length: PERF_WARMUP + PERF_WINDOW * 3 }, () => 25));
    expect(ev.filter((e) => e.slow)).toHaveLength(1);
    expect(ev.findIndex((e) => e.slow)).toBe(PERF_WARMUP + PERF_WINDOW - 1);
  });

  it('does not call a few hiccups slow', () => {
    const fps = Array.from({ length: PERF_WARMUP + PERF_WINDOW * 2 }, (_, i) => (i % 5 === 0 ? 15 : 60));
    expect(feed(fps).some((e) => e.slow)).toBe(false);
  });

  it('reports the median FPS bucket once', () => {
    const ev = feed(Array.from({ length: PERF_WARMUP + REPORT_AFTER + 10 }, () => 58));
    const buckets = ev.map((e) => e.bucket).filter(Boolean);
    expect(buckets).toEqual(['60']);
  });

  it('buckets and medians', () => {
    expect([60, 50, 30, 20, 10].map(fpsBucket)).toEqual(['60', '45', '30', '20', 'lt20']);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});
