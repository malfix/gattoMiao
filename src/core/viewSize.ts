import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/** Widest view, design px (about 22:9): beyond that the player would see too much of the level. */
export const MAX_VIEW_WIDTH = 1320;

/**
 * Width of the view, in design px, that fills a landscape screen of the given size at the design
 * height: phones are longer than 16:9 and would otherwise show black bars at the sides. Never
 * narrower than the design (tablets keep bars above and below). Always even, so centres stay whole.
 */
export function viewWidthFor(screenW: number, screenH: number): number {
  if (!(screenW > 0) || !(screenH > 0)) return GAME_WIDTH;
  const w = 2 * Math.round((GAME_HEIGHT * screenW) / screenH / 2);
  return Math.max(GAME_WIDTH, Math.min(MAX_VIEW_WIDTH, w));
}

/**
 * How far, in design px, a screen inset (notch, rounded corner) of `inset` CSS px reaches into the
 * view: black bars at the sides, if any, absorb it first.
 */
export function insetInView(inset: number, screenW: number, screenH: number, viewW: number): number {
  const scale = Math.min(screenW / viewW, screenH / GAME_HEIGHT);
  if (!(scale > 0)) return 0;
  const bar = (screenW - viewW * scale) / 2;
  return Math.max(0, Math.round((inset - bar) / scale));
}
