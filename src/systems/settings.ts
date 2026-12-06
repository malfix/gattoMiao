import {
  DEFAULT_PAD_BINDINGS,
  cloneBindings,
  parseBindings,
  serializeBindings,
  type PadAction,
  type PadBindings,
} from '../core/bindings';

const STORAGE_KEY = 'gattoMiao.padBindings';

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // e.g. storage disabled by the browser
  }
}

let current: PadBindings = parseBindings(storage()?.getItem(STORAGE_KEY));

/** Current gamepad bindings, persisted in localStorage. */
export const padBindings = {
  get(): Readonly<PadBindings> {
    return current;
  },
  set(b: PadBindings): void {
    current = cloneBindings(b);
    try {
      storage()?.setItem(STORAGE_KEY, serializeBindings(current));
    } catch {
      // quota / private mode: keep the bindings for this session only
    }
  },
  reset(): void {
    this.set(cloneBindings(DEFAULT_PAD_BINDINGS));
  },
  /** True if any button of `action` is down on `pad` (buttons the pad lacks count as up). */
  isDown(pad: { buttons: ArrayLike<{ pressed: boolean } | undefined> }, action: PadAction): boolean {
    return current[action].some((i) => pad.buttons[i]?.pressed === true);
  },
};
