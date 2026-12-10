import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/config';
import { BREEDS } from '../../src/core/breeds';
import { BREEDS_EN, detectLang, DICTIONARIES, LEVELS_EN, levelHints, levelName, setLang, t, tn, type MsgKey } from '../../src/core/i18n';
import { keyName, rebindKey, cloneKeyBindings, DEFAULT_KEY_BINDINGS } from '../../src/core/keyBindings';
import { parseLevel } from '../../src/level/loader';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => setLang('it'));

describe('i18n', () => {
  it('every message has the same {placeholders} in Italian and English', () => {
    for (const key of Object.keys(DICTIONARIES.it) as MsgKey[]) {
      expect(placeholders(DICTIONARIES.en[key]), key).toEqual(placeholders(DICTIONARIES.it[key]));
      expect(DICTIONARIES.en[key].length, key).toBeGreaterThan(0);
    }
  });

  it('detects the language: saved choice first, then the browser (Italian → it, else en)', () => {
    expect(detectLang('en', 'it-IT')).toBe('en');
    expect(detectLang(null, 'it-IT')).toBe('it');
    expect(detectLang(null, 'en-US')).toBe('en');
    expect(detectLang('xx', 'de-DE')).toBe('en');
    expect(detectLang(undefined, undefined)).toBe('en');
  });

  it('fills parameters and picks singular / plural', () => {
    setLang('it');
    expect(tn('game.needFish', 1)).toBe('Serve ancora 1 pesce');
    expect(tn('game.needFish', 3)).toBe('Servono ancora 3 pesci');
    setLang('en');
    expect(t('levels.goalFish', { n: 5 })).toBe('★ all 5 fish');
    expect(tn('game.needFish', 1)).toBe('You need 1 more fish');
  });

  it('translates key names and rebind messages', () => {
    setLang('en');
    expect(keyName('Space')).toBe('Space');
    expect(keyName('ShiftLeft')).toBe('Left Shift');
    const r = rebindKey(cloneKeyBindings(DEFAULT_KEY_BINDINGS), 'jump', 0, 'KeyM');
    expect(r.ok ? '' : r.reason).toBe('M cannot be assigned');
    setLang('it');
    expect(keyName('Space')).toBe('Spazio');
  });

  it('every level has an English name and hints matching the Italian ones (count and key placeholders)', () => {
    for (const key of LEVELS) {
      const level = parseLevel(JSON.parse(readFileSync(join(__dirname, '../../public/levels', `${key}.json`), 'utf8')));
      const en = LEVELS_EN[key];
      expect(en, key).toBeDefined();
      expect(en!.hints.length, key).toBe(level.hints.length);
      en!.hints.forEach((h, i) => expect(placeholders(h), `${key} hint ${i}`).toEqual(placeholders(level.hints[i]!)));
      setLang('en');
      expect(levelName(key, level.name)).toBe(en!.name);
      expect(levelHints(key, level.hints)).toEqual(en!.hints);
      setLang('it');
      expect(levelName(key, level.name)).toBe(level.name);
    }
  });

  it('every breed has an English name and blurb', () => {
    for (const b of BREEDS) {
      expect(BREEDS_EN[b.id]?.name, b.id).toBeTruthy();
      expect(BREEDS_EN[b.id]?.blurb, b.id).toBeTruthy();
    }
  });
});
