import { describe, expect, it } from 'vitest';
import {
  actionOfKey,
  clearKey,
  cloneKeyBindings,
  DEFAULT_KEY_BINDINGS,
  describeKeys,
  describeMove,
  fillKeyHints,
  KEY_ACTIONS,
  keyName,
  parseKeyBindings,
  rebindKey,
  serializeKeyBindings,
  type KeyBindings,
} from '../../src/core/keyBindings';

const def = () => cloneKeyBindings(DEFAULT_KEY_BINDINGS);
const ok = (r: ReturnType<typeof rebindKey>): KeyBindings => {
  if (!r.ok) throw new Error(r.reason);
  return r.bindings;
};

describe('key bindings', () => {
  it('defaults: WASD + arrows, Space, K / Shift, J, Esc, with no key used twice', () => {
    const d = def();
    expect(describeKeys(d, 'up')).toBe('W / ↑');
    expect(describeKeys(d, 'jump')).toBe('Spazio');
    expect(describeKeys(d, 'dash')).toBe('K / Shift sx');
    const all = KEY_ACTIONS.flatMap((a) => d[a]).filter(Boolean);
    expect(new Set(all).size).toBe(all.length);
    expect(actionOfKey(d, 'ArrowLeft')).toBe('left');
    expect(actionOfKey(d, 'KeyZ')).toBeNull();
  });

  it('names keys readably', () => {
    expect(keyName('KeyQ')).toBe('Q');
    expect(keyName('Digit3')).toBe('3');
    expect(keyName('Numpad8')).toBe('Num 8');
    expect(keyName(null)).toBe('—');
  });

  it('binds a free key to a slot', () => {
    const b = ok(rebindKey(def(), 'jump', 1, 'KeyZ'));
    expect(b.jump).toEqual(['Space', 'KeyZ']);
  });

  it('swaps when the key belongs to another action', () => {
    // Put J (scratch) on jump's primary: scratch gets Space.
    const b = ok(rebindKey(def(), 'jump', 0, 'KeyJ'));
    expect(b.jump).toEqual(['KeyJ', null]);
    expect(b.scratch).toEqual(['Space', null]);
  });

  it('refuses a swap that would leave an action without keys', () => {
    // jump slot 1 is empty: taking J leaves scratch with nothing.
    const r = rebindKey(def(), 'jump', 1, 'KeyJ');
    expect(r.ok).toBe(false);
  });

  it('moving a key to the other slot of the same action swaps the two', () => {
    expect(ok(rebindKey(def(), 'up', 1, 'KeyW')).up).toEqual(['ArrowUp', 'KeyW']);
    expect(ok(rebindKey(def(), 'up', 0, 'KeyW')).up).toEqual(['KeyW', 'ArrowUp']);
  });

  it('refuses reserved keys (M is audio, Escape cancels in the options)', () => {
    expect(rebindKey(def(), 'jump', 0, 'KeyM').ok).toBe(false);
    expect(rebindKey(def(), 'pause', 1, 'Escape').ok).toBe(false);
  });

  it('clears a slot unless it is the only key', () => {
    expect(ok(clearKey(def(), 'up', 1)).up).toEqual(['KeyW', null]);
    expect(clearKey(def(), 'jump', 0).ok).toBe(false);
  });

  it('round-trips through storage and rejects bad data', () => {
    const b = ok(rebindKey(def(), 'jump', 1, 'KeyZ'));
    expect(parseKeyBindings(serializeKeyBindings(b))).toEqual(b);
    expect(parseKeyBindings(null)).toEqual(def());
    expect(parseKeyBindings('{')).toEqual(def());
    expect(parseKeyBindings('[]')).toEqual(def());
    // Conflicting stored keys → defaults.
    expect(parseKeyBindings(JSON.stringify({ ...def(), jump: ['KeyJ', null] }))).toEqual(def());
    // Unknown / reserved values in one action → that action's defaults.
    expect(parseKeyBindings(JSON.stringify({ jump: [42, 'KeyM'] })).jump).toEqual(['Space', null]);
  });

  it('fills key placeholders in hints with the current keys', () => {
    expect(describeMove(def())).toBe('WASD / ↑←↓→');
    expect(fillKeyHints('{move}: muoviti', def())).toBe('WASD / ↑←↓→: muoviti');
    const b = ok(rebindKey(def(), 'jump', 0, 'KeyZ'));
    expect(fillKeyHints('{jump}: salta, {scratch}: graffia, {nope}', b)).toBe('Z: salta, J: graffia, {nope}');
  });

  it('gives the view-turn actions Q / E when migrating bindings saved before them', () => {
    const old = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space', null], dash: ['KeyK', 'ShiftLeft'], scratch: ['KeyJ', null], pause: ['Escape', null] };
    const b = parseKeyBindings(JSON.stringify(old));
    expect(b.rotateLeft).toEqual(['KeyQ', null]);
    expect(b.rotateRight).toEqual(['KeyE', null]);
    expect(b.dash).toEqual(['KeyK', 'ShiftLeft']);
  });

  it('keeps a custom key on Q and gives the turn action a free fallback key', () => {
    const old = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], jump: ['Space', null], dash: ['KeyQ', 'ShiftLeft'], scratch: ['KeyJ', null], pause: ['Escape', null] };
    const b = parseKeyBindings(JSON.stringify(old));
    expect(b.dash).toEqual(['KeyQ', 'ShiftLeft']);
    expect(b.rotateLeft).toEqual(['BracketLeft', null]);
    expect(b.rotateRight).toEqual(['KeyE', null]);
  });
});
