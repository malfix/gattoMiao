import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAD_BINDINGS,
  PAD_ACTIONS,
  describeAction,
  isBindable,
  parseBindings,
  rebind,
  serializeBindings,
  type PadBindings,
} from '../../src/core/bindings';

const allButtons = (b: PadBindings) => PAD_ACTIONS.flatMap((a) => b[a]);
const expectValid = (b: PadBindings) => {
  for (const a of PAD_ACTIONS) expect(b[a].length).toBeGreaterThan(0);
  const all = allButtons(b);
  expect(new Set(all).size).toBe(all.length);
};

describe('pad bindings', () => {
  it('defaults match the documented Xbox layout', () => {
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'jump')).toBe('A');
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'dash')).toBe('B');
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'scratch')).toBe('X');
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'rotateLeft')).toBe('LB');
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'rotateRight')).toBe('RB');
    expect(describeAction(DEFAULT_PAD_BINDINGS, 'pause')).toBe('Menu');
    expectValid({ ...DEFAULT_PAD_BINDINGS });
  });

  it('rebinds to a free button without touching other actions', () => {
    const b = rebind(DEFAULT_PAD_BINDINGS, 'scratch', 3);
    expect(b.scratch).toEqual([3]);
    expect(b.jump).toEqual([0]);
    expect(b.dash).toEqual([1]);
    expect(b.rotateRight).toEqual([5]);
    expectValid(b);
  });

  it('does not mutate its input', () => {
    rebind(DEFAULT_PAD_BINDINGS, 'jump', 3);
    expect(DEFAULT_PAD_BINDINGS.jump).toEqual([0]);
  });

  it('steals a button from another action that still has others', () => {
    const start = { ...DEFAULT_PAD_BINDINGS, dash: [1, 3] };
    const b = rebind(start, 'jump', 3); // Y was a second dash button
    expect(b.jump).toEqual([3]);
    expect(b.dash).toEqual([1]);
    expectValid(b);
  });

  it('swaps when the other action would be left without buttons', () => {
    const b = rebind(DEFAULT_PAD_BINDINGS, 'jump', 2); // X was scratch's only button
    expect(b.jump).toEqual([2]);
    expect(b.scratch).toEqual([0]);
    expectValid(b);
  });

  it('keeps every action reachable across many rebinds', () => {
    let b: PadBindings = { ...DEFAULT_PAD_BINDINGS };
    const buttons = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    for (let i = 0; i < 200; i++) {
      b = rebind(b, PAD_ACTIONS[i % PAD_ACTIONS.length]!, buttons[(i * 7) % buttons.length]!);
      expectValid(b);
    }
  });

  it('refuses the d-pad, which moves the cat', () => {
    for (const d of [12, 13, 14, 15]) expect(isBindable(d)).toBe(false);
    expect(() => rebind(DEFAULT_PAD_BINDINGS, 'jump', 12)).toThrow(RangeError);
    expect(isBindable(-1)).toBe(false);
    expect(isBindable(1.5)).toBe(false);
  });

  it('round-trips through storage', () => {
    const b = rebind(rebind(DEFAULT_PAD_BINDINGS, 'jump', 7), 'pause', 8);
    expect(parseBindings(serializeBindings(b))).toEqual(b);
  });

  it('falls back to defaults on missing or malformed data', () => {
    const defaults = { ...DEFAULT_PAD_BINDINGS };
    expect(parseBindings(null)).toEqual(defaults);
    expect(parseBindings('not json')).toEqual(defaults);
    expect(parseBindings('42')).toEqual(defaults);
    expect(parseBindings('{"jump":"A"}')).toEqual(defaults);
    expect(parseBindings('{"jump":[13]}')).toEqual(defaults); // d-pad is reserved
  });

  it('keeps valid actions from partial data', () => {
    expect(parseBindings('{"scratch":[3]}').scratch).toEqual([3]);
  });

  it('gives the view-turn actions LB / RB when migrating bindings saved before them', () => {
    // Old defaults: dash had RB as a second button, no turn actions yet.
    const b = parseBindings('{"jump":[0],"dash":[1,5],"scratch":[2],"pause":[9]}');
    expect(b.dash).toEqual([1]);
    expect(b.rotateLeft).toEqual([4]);
    expect(b.rotateRight).toEqual([5]);
    expectValid(b);
  });

  it('keeps old custom bindings and falls back to the triggers when LB / RB are taken', () => {
    const b = parseBindings('{"jump":[4],"dash":[5],"scratch":[2],"pause":[9]}');
    expect(b.jump).toEqual([4]);
    expect(b.dash).toEqual([5]);
    expect(b.rotateLeft).toEqual([6]);
    expect(b.rotateRight).toEqual([7]);
    expectValid(b);
  });

  it('rejects stored data whose buttons collide', () => {
    expect(parseBindings('{"jump":[2],"scratch":[2]}')).toEqual({ ...DEFAULT_PAD_BINDINGS });
    // Stored jump on X collides with the default scratch (X) → defaults.
    expect(parseBindings('{"jump":[2]}')).toEqual({ ...DEFAULT_PAD_BINDINGS });
  });
});
