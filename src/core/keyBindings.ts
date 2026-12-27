/**
 * Keyboard bindings: every action has two slots (primary, secondary) holding a
 * KeyboardEvent.code ('KeyW', 'ArrowUp', 'Space'...) or null. Pure logic, no Phaser.
 * A key belongs to at most one slot, and every action always keeps at least one key.
 */

import { t } from './i18n';

export const KEY_ACTIONS = ['up', 'down', 'left', 'right', 'jump', 'dash', 'scratch', 'meow', 'rotateLeft', 'rotateRight', 'pause'] as const;
export type KeyAction = (typeof KEY_ACTIONS)[number];
export type KeySlots = [string | null, string | null];
export type KeyBindings = Record<KeyAction, KeySlots>;

/** Action name in the current language. */
export const keyActionLabel = (a: KeyAction): string => t(`action.${a}`);

export const DEFAULT_KEY_BINDINGS: Readonly<KeyBindings> = Object.freeze({
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space', null],
  dash: ['KeyK', 'ShiftLeft'],
  scratch: ['KeyJ', null],
  meow: ['KeyL', null],
  rotateLeft: ['KeyQ', null],
  rotateRight: ['KeyE', null],
  pause: ['Escape', null],
} as KeyBindings);

/**
 * Keys tried, in order, for an action added after the player saved their bindings when its
 * default key is already taken (an action must always keep a key).
 */
const FALLBACK_KEYS: readonly string[] = ['BracketLeft', 'BracketRight', 'Comma', 'Period', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];

/**
 * Keys that cannot be bound: M toggles audio, and system keys would fight the browser.
 * (Escape stays the default pause key, but in the options screen it cancels a rebind.)
 */
export const RESERVED_KEYS: readonly string[] = ['KeyM', 'Tab', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F5', 'F11', 'F12'];

export const isBindableKey = (code: string): boolean => typeof code === 'string' && code.length > 0 && !RESERVED_KEYS.includes(code) && code !== 'Escape';

export const cloneKeyBindings = (b: Readonly<KeyBindings>): KeyBindings =>
  Object.fromEntries(KEY_ACTIONS.map((a) => [a, [...b[a]] as KeySlots])) as KeyBindings;

/** Keys whose name depends on the language (see core/i18n.ts). */
const TRANSLATED = ['Space', 'Enter', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'CapsLock'] as const;

const NAMED: Record<string, string> = {
  Escape: 'Esc',
  Backspace: 'Backspace',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
};

/** Short label for a KeyboardEvent.code. */
export function keyName(code: string | null): string {
  if (!code) return '—';
  if ((TRANSLATED as readonly string[]).includes(code)) return t(`key.${code as (typeof TRANSLATED)[number]}`);
  if (NAMED[code]) return NAMED[code]!;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return `Num ${code.slice(6)}`;
  return code;
}

/** "W / ↑" style description of an action's keys. */
export const describeKeys = (b: Readonly<KeyBindings>, action: KeyAction): string =>
  b[action]
    .filter((c): c is string => c !== null)
    .map(keyName)
    .join(' / ');

/** Action bound to `code`, if any. */
export function actionOfKey(b: Readonly<KeyBindings>, code: string): KeyAction | null {
  for (const a of KEY_ACTIONS) if (b[a].includes(code)) return a;
  return null;
}

export type RebindResult = { ok: true; bindings: KeyBindings } | { ok: false; reason: string };

/**
 * Puts `code` in `slot` of `action`. If another slot held `code`, it receives the key `action`
 * had in that slot (a swap); refused when that would leave some action with no key at all.
 */
export function rebindKey(b: Readonly<KeyBindings>, action: KeyAction, slot: 0 | 1, code: string): RebindResult {
  if (!isBindableKey(code)) return { ok: false, reason: t('controls.notBindable', { key: keyName(code) }) };
  const out = cloneKeyBindings(b);
  const previous = out[action][slot];
  for (const a of KEY_ACTIONS)
    for (const s of [0, 1] as const) if (out[a][s] === code && !(a === action && s === slot)) out[a][s] = previous;
  out[action][slot] = code;
  // Same key in both slots of one action (swap within the action) is fine as a single key.
  if (out[action][0] === out[action][1]) out[action][1 - slot] = null;
  const empty = KEY_ACTIONS.find((a) => out[a][0] === null && out[a][1] === null);
  if (empty) return { ok: false, reason: t('controls.onlyKey', { key: keyName(code), action: keyActionLabel(empty) }) };
  return { ok: true, bindings: out };
}

/** Empties a slot, unless it holds the action's only key. */
export function clearKey(b: Readonly<KeyBindings>, action: KeyAction, slot: 0 | 1): RebindResult {
  const out = cloneKeyBindings(b);
  out[action][slot] = null;
  if (out[action][0] === null && out[action][1] === null)
    return { ok: false, reason: t('controls.needOneKey', { action: keyActionLabel(action) }) };
  return { ok: true, bindings: out };
}

/** Parses stored bindings; anything malformed or conflicting falls back to the defaults. */
export function parseKeyBindings(raw: string | null | undefined): KeyBindings {
  const def = cloneKeyBindings(DEFAULT_KEY_BINDINGS);
  if (!raw) return def;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return def;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return def;
  const out = cloneKeyBindings(DEFAULT_KEY_BINDINGS);
  const missing: KeyAction[] = [];
  for (const a of KEY_ACTIONS) {
    const v = (data as Record<string, unknown>)[a];
    if (!(a in data)) missing.push(a);
    if (!Array.isArray(v) || v.length !== 2) continue;
    const slots = v.map((c) => (typeof c === 'string' && (isBindableKey(c) || (a === 'pause' && c === 'Escape')) ? c : null)) as KeySlots;
    if (slots[0] !== null || slots[1] !== null) out[a] = slots[0] === slots[1] ? [slots[0], null] : slots;
  }
  // Actions newer than the saved bindings keep their default keys unless the player already uses
  // them for something else: then they get the first free fallback key.
  const stored = new Set(KEY_ACTIONS.filter((a) => !missing.includes(a)).flatMap((a) => out[a]));
  for (const a of missing) {
    const slots = out[a].map((c) => (c !== null && stored.has(c) ? null : c)) as KeySlots;
    if (slots[0] === null && slots[1] === null) slots[0] = FALLBACK_KEYS.find((k) => !stored.has(k)) ?? null;
    out[a] = slots[0] === null ? [slots[1], null] : slots;
    for (const c of out[a]) if (c !== null) stored.add(c);
  }
  const all = KEY_ACTIONS.flatMap((a) => out[a]).filter((c) => c !== null);
  return new Set(all).size === all.length ? out : def;
}

export const serializeKeyBindings = (b: Readonly<KeyBindings>): string => JSON.stringify(b);

/** "WASD / ↑←↓→": the four movement keys, primary set then secondary set. */
export function describeMove(b: Readonly<KeyBindings>): string {
  const dirs = ['up', 'left', 'down', 'right'] as const;
  const sets = [0, 1].map((s) =>
    dirs
      .map((d) => b[d][s])
      .filter((c): c is string => c !== null)
      .map(keyName),
  );
  return sets
    .filter((set) => set.length > 0)
    .map((set) => (set.every((n) => n.length === 1) ? set.join('') : set.join(' ')))
    .join(' / ');
}

/**
 * Replaces {move} and {<action>} in a hint with the player's current keys, or with `labels`
 * (e.g. touch button names) when given; a hint starting with a placeholder is capitalised.
 */
export function fillKeyHints(text: string, b: Readonly<KeyBindings>, labels?: Readonly<Record<string, string>>): string {
  const out = text.replace(/\{(\w+)\}/g, (m, name: string) => {
    if (labels) return labels[name] ?? m;
    return name === 'move' ? describeMove(b) : (KEY_ACTIONS as readonly string[]).includes(name) ? describeKeys(b, name as KeyAction) : m;
  });
  return out.charAt(0).toUpperCase() + out.slice(1);
}
