/**
 * Gamepad button bindings (W3C "standard" mapping indices). Pure logic, no Phaser.
 * Each action owns one or more buttons; a button belongs to at most one action.
 */

import { t } from './i18n';

export const PAD_ACTIONS = ['jump', 'dash', 'scratch', 'meow', 'rotateLeft', 'rotateRight', 'pause'] as const;
export type PadAction = (typeof PAD_ACTIONS)[number];
export type PadBindings = Record<PadAction, number[]>;

/** Action name in the current language. */
export const padActionLabel = (a: PadAction): string => t(`action.${a}`);

/** Xbox labels for the standard mapping. */
export const BUTTON_NAMES: Record<number, string> = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  4: 'LB',
  5: 'RB',
  6: 'LT',
  7: 'RT',
  8: 'View',
  9: 'Menu',
  10: 'L3',
  11: 'R3',
  16: 'Xbox',
};

/** D-pad moves the cat, so its buttons cannot be bound to actions. */
export const RESERVED_BUTTONS: readonly number[] = [12, 13, 14, 15];
const MAX_BUTTON = 31;

export const DEFAULT_PAD_BINDINGS: Readonly<PadBindings> = Object.freeze({
  jump: [0],
  dash: [1],
  scratch: [2],
  meow: [3],
  rotateLeft: [4],
  rotateRight: [5],
  pause: [9],
});

/** Buttons tried for an action added after the bindings were saved, when its defaults are taken. */
const FALLBACK_BUTTONS: Partial<Record<PadAction, number[]>> = { rotateLeft: [6], rotateRight: [7], meow: [10, 11] };

export const cloneBindings = (b: Readonly<PadBindings>): PadBindings =>
  Object.fromEntries(PAD_ACTIONS.map((a) => [a, [...b[a]]])) as PadBindings;

const DPAD = { 12: 'pad.up', 13: 'pad.down', 14: 'pad.left', 15: 'pad.right' } as const;

export const buttonName = (index: number): string =>
  index in DPAD ? t(DPAD[index as keyof typeof DPAD]) : (BUTTON_NAMES[index] ?? t('pad.button', { n: index }));

export const describeAction = (b: Readonly<PadBindings>, action: PadAction): string =>
  b[action].map(buttonName).join(' / ');

export const isBindable = (button: number): boolean =>
  Number.isInteger(button) && button >= 0 && button <= MAX_BUTTON && !RESERVED_BUTTONS.includes(button);

/**
 * Binds `button` as the only button of `action`. If another action used `button`, it loses it;
 * an action left with no buttons takes over the ones `action` had before, so every action stays reachable.
 */
export function rebind(b: Readonly<PadBindings>, action: PadAction, button: number): PadBindings {
  if (!isBindable(button)) throw new RangeError(`button ${button} cannot be bound`);
  const out = cloneBindings(b);
  const previous = out[action];
  out[action] = [button];
  for (const other of PAD_ACTIONS) {
    if (other === action) continue;
    out[other] = out[other].filter((x) => x !== button);
    if (out[other].length === 0) out[other] = previous.filter((x) => x !== button);
    if (out[other].length === 0) out[other] = [...DEFAULT_PAD_BINDINGS[other]].filter((x) => x !== button);
  }
  return out;
}

/** Parses stored bindings; anything malformed falls back to the defaults for that action. */
export function parseBindings(raw: string | null | undefined): PadBindings {
  const out = cloneBindings(DEFAULT_PAD_BINDINGS);
  if (!raw) return out;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return out;
  }
  if (!data || typeof data !== 'object') return out;
  const used = new Set<number>();
  const missing: PadAction[] = [];
  for (const action of PAD_ACTIONS) {
    const v = (data as Record<string, unknown>)[action];
    if (!(action in data)) missing.push(action);
    if (!Array.isArray(v)) continue;
    const buttons = [...new Set(v.filter((x): x is number => typeof x === 'number' && isBindable(x)))];
    if (buttons.length > 0 && buttons.every((x) => !used.has(x))) {
      out[action] = buttons;
      buttons.forEach((x) => used.add(x));
    }
  }
  // Actions newer than the saved bindings take their default buttons from an action that has
  // others to spare (dash used to own RB as a second button), or a free fallback button.
  for (const action of missing) {
    const mine: number[] = [];
    for (const x of DEFAULT_PAD_BINDINGS[action]) {
      const owner = PAD_ACTIONS.find((a) => a !== action && !missing.includes(a) && out[a].includes(x));
      if (!owner) mine.push(x);
      else if (out[owner].length > 1) {
        out[owner] = out[owner].filter((y) => y !== x);
        mine.push(x);
      }
    }
    if (mine.length === 0) {
      const taken = new Set(PAD_ACTIONS.filter((a) => a !== action).flatMap((a) => out[a]));
      const free = (FALLBACK_BUTTONS[action] ?? []).find((x) => !taken.has(x));
      if (free !== undefined) mine.push(free);
    }
    if (mine.length > 0) out[action] = mine;
  }
  // Defaults restored above may collide with stored buttons: start over if so.
  const all = PAD_ACTIONS.flatMap((a) => out[a]);
  return new Set(all).size === all.length ? out : cloneBindings(DEFAULT_PAD_BINDINGS);
}

export const serializeBindings = (b: Readonly<PadBindings>): string => JSON.stringify(b);
