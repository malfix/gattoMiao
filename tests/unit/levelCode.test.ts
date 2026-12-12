import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codeFromText, codeId, decodeLevel, encodeLevel } from '../../src/core/levelCode';

describe('level share codes', () => {
  it('round-trip every shipped level, much smaller than the JSON', async () => {
    for (let n = 1; n <= 8; n++) {
      const raw = JSON.parse(readFileSync(`public/levels/level${n}.json`, 'utf8'));
      const code = await encodeLevel(raw);
      expect(code.startsWith('g1.')).toBe(true);
      expect(code).toMatch(/^g1\.[A-Za-z0-9_-]+$/); // URL-safe
      expect(code.length).toBeLessThan(JSON.stringify(raw).length / 2);
      expect(await decodeLevel(code)).toEqual(raw);
    }
  });

  it('finds the code in a pasted link and rejects junk', async () => {
    expect(codeFromText('https://x.io/gattoMiao/#lvl=g1.abc-_9')).toBe('g1.abc-_9');
    expect(codeFromText('  g1.QQ ')).toBe('g1.QQ');
    expect(codeFromText('ciao')).toBeNull();
    await expect(decodeLevel('nope')).rejects.toThrow();
    await expect(decodeLevel('g1.@@@@')).rejects.toThrow();
  });

  it('ids are stable and differ between codes', () => {
    expect(codeId('g1.a')).toBe(codeId('g1.a'));
    expect(codeId('g1.a')).not.toBe(codeId('g1.b'));
  });
});
