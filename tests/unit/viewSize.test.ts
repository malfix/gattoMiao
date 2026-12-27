import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH } from '../../src/config';
import { insetInView, MAX_VIEW_WIDTH, viewWidthFor } from '../../src/core/viewSize';

describe('viewWidthFor', () => {
  it('keeps the design width on 16:9 and on squarer screens', () => {
    expect(viewWidthFor(1280, 720)).toBe(GAME_WIDTH);
    expect(viewWidthFor(1024, 768)).toBe(GAME_WIDTH);
  });
  it('fills longer phone screens, up to a limit', () => {
    expect(viewWidthFor(800, 360)).toBe(1200); // 20:9
    expect(viewWidthFor(844, 390) / GAME_HEIGHT).toBeCloseTo(844 / 390, 2);
    expect(viewWidthFor(3000, 500)).toBe(MAX_VIEW_WIDTH);
  });
  it('survives a hidden window', () => expect(viewWidthFor(0, 0)).toBe(GAME_WIDTH));
});

describe('insetInView', () => {
  it('converts a notch to design px when the view fills the screen', () => expect(insetInView(40, 800, 360, 1200)).toBe(60));
  it('ignores a notch hidden by the side bars', () => expect(insetInView(40, 800, 360, 960)).toBe(0));
});
