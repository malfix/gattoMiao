/** Shared look of the drawn styles: flat colours, outlines and shade as the theme wants them. */
import { halftone, type Ctx } from '../canvasKit';
import { THEME, tone } from './theme';

export const INK = THEME.ink;

export interface ShapeOptions {
  /** Outline thickness outside the shape, px (0 = none). */
  lw?: number;
  /** Offset of the shade along the lower right side, px (0 = none). */
  shade?: number;
}

/** Crescents of the shade: offset (× shade), fill. A negative offset lights the upper left side. */
const crescents = (c: Ctx): [number, string | CanvasPattern][] => {
  if (THEME.shade === 'cel') return [[1, 'rgba(60,10,90,.24)']];
  if (THEME.shade === 'dots') return [[1.9, halftone(c)]];
  return [[0.8, 'rgba(150,80,130,.09)'], [1.6, 'rgba(150,80,130,.09)'], [2.6, 'rgba(150,80,130,.08)'], [-0.9, 'rgba(255,255,255,.28)']];
};

/** Fills an SVG path with a flat colour, its shade and (if the theme has it) an ink outline. */
export function shape(c: Ctx, d: string | Path2D, fill: string, { lw = 1.2, shade = 1.6 }: ShapeOptions = {}): void {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.lineJoin = c.lineCap = 'round';
  if (lw && THEME.outlined) {
    c.strokeStyle = INK;
    c.lineWidth = lw * 2;
    c.stroke(p);
  }
  c.fillStyle = tone(fill);
  c.fill(p);
  if (!shade) return;
  c.save();
  c.clip(p);
  for (const [k, col] of crescents(c)) {
    const lit = new Path2D();
    lit.rect(-400, -400, 1200, 1200);
    lit.addPath(p, new DOMMatrix().translate(-shade * k, -shade * k));
    c.fillStyle = col;
    c.fill(lit, 'evenodd');
  }
  c.restore();
}

/** SVG path of an ellipse. */
export const oval = (x: number, y: number, rx: number, ry: number): string => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

export function stroke(c: Ctx, d: string, col: string, width: number): void {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = tone(col);
  c.lineWidth = width;
  c.stroke(new Path2D(d));
}

/** An ink contour: nothing in a theme without outlines. */
export function outline(c: Ctx, d: string, width: number): void {
  if (THEME.outlined) stroke(c, d, INK, width);
}

export function flat(c: Ctx, d: string, fill: string | CanvasPattern): void {
  c.fillStyle = typeof fill === 'string' ? tone(fill) : fill;
  c.fill(new Path2D(d));
}

/** Fill of the shade on the ground: contact shadows, foot of a wall. */
export const groundShade = (c: Ctx): string | CanvasPattern => (THEME.shade === 'dots' ? halftone(c) : THEME.shade === 'soft' ? 'rgba(120,80,130,.18)' : 'rgba(40,10,70,.25)');

export const contactShadow = (c: Ctx, x: number, y: number, rx: number, ry = rx * 0.4): void => flat(c, oval(x, y, rx, ry), groundShade(c));
