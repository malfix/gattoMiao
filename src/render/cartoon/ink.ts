/** Shared look of the cartoon style: dark ink outlines, flat colours, a hard two-tone shade. */
import type { Ctx } from '../canvasKit';

export const INK = '#2a1a3a';
export const SHADE = 'rgba(60,10,90,.24)';

export interface ShapeOptions {
  /** Outline thickness outside the shape, px (0 = none). */
  lw?: number;
  /** Offset of the hard shade along the lower right side, px (0 = none). */
  shade?: number;
}

/** Fills an SVG path with a flat colour, a crescent of shade and an ink outline. */
export function shape(c: Ctx, d: string | Path2D, fill: string, { lw = 1.2, shade = 1.6 }: ShapeOptions = {}): void {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.lineJoin = c.lineCap = 'round';
  if (lw) {
    c.strokeStyle = INK;
    c.lineWidth = lw * 2;
    c.stroke(p);
  }
  c.fillStyle = fill;
  c.fill(p);
  if (!shade) return;
  c.save();
  c.clip(p);
  const lit = new Path2D();
  lit.rect(-400, -400, 1200, 1200);
  lit.addPath(p, new DOMMatrix().translate(-shade, -shade));
  c.fillStyle = SHADE;
  c.fill(lit, 'evenodd');
  c.restore();
}

/** SVG path of an ellipse. */
export const oval = (x: number, y: number, rx: number, ry: number): string => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

export function stroke(c: Ctx, d: string, col: string, width: number): void {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke(new Path2D(d));
}

export function flat(c: Ctx, d: string, fill: string): void {
  c.fillStyle = fill;
  c.fill(new Path2D(d));
}

export const contactShadow = (c: Ctx, x: number, y: number, rx: number, ry = rx * 0.4): void => flat(c, oval(x, y, rx, ry), 'rgba(40,10,70,.25)');
