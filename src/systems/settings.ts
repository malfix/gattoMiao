import { breedById, type Breed } from '../core/breeds';
import { accessoryById, cleanName, skinOf, type Accessory } from '../core/accessories';
import { detectLang, getLang, setLang, type Lang } from '../core/i18n';
import { cloneKeyBindings, DEFAULT_KEY_BINDINGS, parseKeyBindings, serializeKeyBindings, type KeyAction, type KeyBindings } from '../core/keyBindings';
import {
  DEFAULT_PAD_BINDINGS,
  cloneBindings,
  parseBindings,
  serializeBindings,
  type PadAction,
  type PadBindings,
} from '../core/bindings';
import { storage } from './storage';

const STORAGE_KEY = 'gattoMiao.padBindings';

let current: PadBindings = parseBindings(storage.get(STORAGE_KEY));

/** Current gamepad bindings, persisted in localStorage. */
export const padBindings = {
  get(): Readonly<PadBindings> {
    return current;
  },
  set(b: PadBindings): void {
    current = cloneBindings(b);
    storage.set(STORAGE_KEY, serializeBindings(current));
  },
  reset(): void {
    this.set(cloneBindings(DEFAULT_PAD_BINDINGS));
  },
  /** True if any button of `action` is down on `pad` (buttons the pad lacks count as up). */
  isDown(pad: { buttons: ArrayLike<{ pressed: boolean } | undefined> }, action: PadAction): boolean {
    return current[action].some((i) => pad.buttons[i]?.pressed === true);
  },
};

const BREED_KEY = 'gattoMiao.breed';
let breedId: string = breedById(storage.get(BREED_KEY)).id;

/** Chosen cat breed, persisted in localStorage. Unknown ids fall back to the default breed. */
export const catBreed = {
  get(): Breed {
    return breedById(breedId);
  },
  set(id: string): void {
    breedId = breedById(id).id;
    storage.set(BREED_KEY, breedId);
  },
};

const KEYS_KEY = 'gattoMiao.keyBindings';
let keys: KeyBindings = parseKeyBindings(storage.get(KEYS_KEY));

/** Current keyboard bindings (KeyboardEvent.code per action slot), persisted in localStorage. */
export const keyBindings = {
  get(): Readonly<KeyBindings> {
    return keys;
  },
  set(b: KeyBindings): void {
    keys = cloneKeyBindings(b);
    storage.set(KEYS_KEY, serializeKeyBindings(keys));
  },
  reset(): void {
    this.set(cloneKeyBindings(DEFAULT_KEY_BINDINGS));
  },
  /** True if `code` is one of the keys of `action`. */
  is(action: KeyAction, code: string): boolean {
    return keys[action].includes(code);
  },
};

const LANG_KEY = 'gattoMiao.lang';
setLang(detectLang(storage.get(LANG_KEY), typeof navigator === 'undefined' ? undefined : navigator.language));

/** UI language: saved choice, else the browser's (Italian → it, other → en). */
export const language = {
  get(): Lang {
    return getLang();
  },
  set(l: Lang): void {
    setLang(l);
    storage.set(LANG_KEY, l);
  },
};

/** A boolean preference in localStorage ('1' / '0'). */
function flag(key: string, initial: boolean) {
  let v = storage.get(key) === null ? initial : storage.get(key) === '1';
  return {
    get(): boolean {
      return v;
    },
    set(on: boolean): void {
      v = on;
      storage.set(key, on ? '1' : '0');
    },
  };
}

/** An integer preference 0..10 in localStorage. */
function level(key: string, initial: number) {
  const raw = Number(storage.get(key));
  let v = storage.get(key) !== null && Number.isInteger(raw) && raw >= 0 && raw <= 10 ? raw : initial;
  return {
    get(): number {
      return v;
    },
    set(n: number): void {
      v = Math.max(0, Math.min(10, Math.round(n)));
      storage.set(key, String(v));
    },
  };
}

/** Show the best-run ghost in levels already completed. */
export const showGhost = flag('gattoMiao.ghost', true);
/** Assist mode: lives are never lost, more forgiving jump timing. */
export const assistMode = flag('gattoMiao.assist', false);
/** Anonymous play statistics (systems/analytics.ts); the player can turn them off. */
export const analyticsEnabled = flag('gattoMiao.analytics', true);
/** Camera shake and red flash on hits (off for players sensitive to them). */
export const screenEffects = flag('gattoMiao.screenFx', true);
/** Larger in-game text (HUD, hints, messages). */
export const bigText = flag('gattoMiao.bigText', false);
/** Volumes 0..10 (10 = the designed mix). */
export const musicVolume = level('gattoMiao.musicVolume', 10);
export const sfxVolume = level('gattoMiao.sfxVolume', 10);

const ACCESSORY_KEY = 'gattoMiao.accessory';
let accessoryId = accessoryById(storage.get(ACCESSORY_KEY)).id;

/** Accessory the cat wears, persisted in localStorage. */
export const catAccessory = {
  get(): Accessory {
    return accessoryById(accessoryId);
  },
  set(id: string): void {
    accessoryId = accessoryById(id).id;
    storage.set(ACCESSORY_KEY, accessoryId);
  },
};

/** Texture family of the chosen breed + accessory (render/catArt.ts). */
export const catSkin = (): string => skinOf(catBreed.get().id, catAccessory.get().id);

const NAME_KEY = 'gattoMiao.catName';
let name = cleanName(storage.get(NAME_KEY));

/** The cat's name ('' = none), shown in the HUD and the statistics. */
export const catName = {
  get(): string {
    return name;
  },
  set(n: string): void {
    name = cleanName(n);
    storage.set(NAME_KEY, name);
  },
};

/** Low quality (render/quality.ts): applied at startup, so changing it reloads the page. */
export const lowQuality = flag('gattoMiao.lowQuality', false);

/**
 * Vibration strength 0..10 (0 = off, 6 = as designed): gamepad rumble and phone buzz.
 * Replaces the old on/off flag 'gattoMiao.vibration' (off → 0, on → 6).
 */
export const vibrationLevel = level('gattoMiao.vibrationLevel', storage.get('gattoMiao.vibration') === '0' ? 0 : 6);
/** Large on-screen touch buttons (×1.25). */
export const bigButtons = flag('gattoMiao.bigButtons', false);

/** Colour-blind friendly cues: blue/orange instead of green/red, plus symbols on the ledge marker. */
export const colorblind = flag('gattoMiao.colorblind', false);
