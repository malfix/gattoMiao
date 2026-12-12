import { breedById, type Breed } from '../core/breeds';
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

/** Show the best-run ghost in levels already completed. */
export const showGhost = flag('gattoMiao.ghost', true);
