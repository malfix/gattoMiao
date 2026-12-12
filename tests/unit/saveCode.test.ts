import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, saveEntries } from '../../src/core/saveCode';

describe('save codes', () => {
  it('carry the gattoMiao entries except ghosts, and round-trip', async () => {
    const all = {
      'gattoMiao.progress': '{"levels":{"level1":{"bestFish":3,"bestTime":20,"noHit":true,"bell":true}}}',
      'gattoMiao.breed': 'nero',
      'gattoMiao.ghost.level1': '{"t":1,"p":[1,2,3]}',
      'other.app': 'x',
    };
    const entries = saveEntries(all);
    expect(Object.keys(entries).sort()).toEqual(['gattoMiao.breed', 'gattoMiao.progress']);
    const code = await encodeSave(entries);
    expect(code).toMatch(/^gmsave1\.[A-Za-z0-9_-]+$/);
    expect(await decodeSave(`  ${code}\n`)).toEqual(entries);
  });

  it('rejects junk', async () => {
    await expect(decodeSave('ciao')).rejects.toThrow();
    await expect(decodeSave('gmsave1.!!!')).rejects.toThrow();
  });
});
