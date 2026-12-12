import { describe, expect, it } from 'vitest';
import { ACCESSORIES, accessoryById, accessoryUnlocked, cleanName, parseSkin, skinOf } from '../../src/core/accessories';

describe('accessories', () => {
  it('skins encode breed + accessory, plain breed when wearing nothing', () => {
    expect(skinOf('rosso', 'none')).toBe('rosso');
    expect(skinOf('rosso', 'fiocco')).toBe('rosso~fiocco');
    expect(parseSkin('nero~corona')).toEqual({ breedId: 'nero', accessoryId: 'corona' });
    expect(parseSkin('nero')).toEqual({ breedId: 'nero', accessoryId: 'none' });
  });

  it('unlock with stars or bells; the collar is free', () => {
    expect(accessoryUnlocked(accessoryById('collare'), 0, 0)).toBe(true);
    expect(accessoryUnlocked(accessoryById('cilindro'), 17, 8)).toBe(false);
    expect(accessoryUnlocked(accessoryById('cilindro'), 18, 0)).toBe(true);
    expect(accessoryUnlocked(accessoryById('corona'), 24, 7)).toBe(false);
    expect(accessoryById('boh').id).toBe('none');
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
  });

  it('cleans typed names', () => {
    expect(cleanName('   Micio   Bello  ')).toBe('Micio Bello');
    expect(cleanName('Un nome lunghissimo davvero')).toHaveLength(14);
    expect(cleanName(null)).toBe('');
  });
});
