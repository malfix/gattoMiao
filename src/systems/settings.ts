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
