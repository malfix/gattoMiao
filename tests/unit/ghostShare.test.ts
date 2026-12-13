import { describe, expect, it } from 'vitest';
import { decodeGhost, encodeGhost, ghostCodeFromText } from '../../src/core/ghostShare';

describe('ghost race links', () => {
  it('round-trip a ghost with its level and runner name', async () => {
    const ghost = { time: 12.5, points: Array.from({ length: 300 }, (_, i) => Math.round(i * 7) / 100) };
    const code = await encodeGhost('level3', 'Briciola', ghost);
    expect(code).toMatch(/^gh1\.[A-Za-z0-9_-]+$/);
    const back = await decodeGhost(code);
    expect(back.level).toBe('level3');
    expect(back.name).toBe('Briciola');
    expect(back.ghost.time).toBeCloseTo(12.5);
    expect(back.ghost.points).toEqual(ghost.points);
    expect(ghostCodeFromText(`https://x/gattoMiao/#ghost=${code}`)).toBe(code);
  });
  it('rejects codes for other things or levels that are not shipped ones', async () => {
    await expect(decodeGhost('g1.abc')).rejects.toThrow();
    const bad = await encodeGhost('custom', 'x', { time: 1, points: [0, 0, 0] });
    await expect(decodeGhost(bad)).rejects.toThrow();
  });
});
