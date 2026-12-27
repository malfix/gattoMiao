/**
 * Vases, powers and lost things. One drawing each, painted by the style in use: outlined flat colours in
 * the drawn styles, soft light and thin edges in the classic one. Frames: vase 30 × 38 (base centre at
 * (15, 33)), everything else 28 × 28.
 */
import type { LostThing, PowerKind } from '../level/schema';
import type { Ctx } from './canvasKit';
import { contactShadow, flat, oval, shape, stroke } from './cartoon/ink';
import { DRAWN } from './style';

export const VASE_W = 30;
export const VASE_PX = 38;
export const VASE_ORIGIN_Y = 33 / VASE_PX;
export const THING_PX = 28;

/** A filled part of the drawing. */
function part(c: Ctx, d: string, fill: string, shade = 1.8): void {
  if (DRAWN) return shape(c, d, fill, { shade });
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  c.save();
  c.clip(p);
  const g = c.createLinearGradient(4, 2, 26, 32);
  g.addColorStop(0, 'rgba(255,255,240,.38)');
  g.addColorStop(0.45, 'rgba(255,255,240,0)');
  g.addColorStop(1, 'rgba(40,20,10,.38)');
  c.fillStyle = g;
  c.fillRect(0, 0, 40, 40);
  c.restore();
  c.strokeStyle = 'rgba(45,28,16,.65)';
  c.lineWidth = 0.7;
  c.stroke(p);
}
/** A line of the drawing (never outlined). */
function line(c: Ctx, d: string, col: string, width: number): void {
  if (DRAWN) return stroke(c, d, col, width);
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col;
  c.lineWidth = width * 0.85;
  c.stroke(new Path2D(d));
}
const dot = (c: Ctx, d: string, col: string): void => {
  if (DRAWN) return flat(c, d, col);
  c.fillStyle = col;
  c.fill(new Path2D(d));
};
const shadow = (c: Ctx, x: number, y: number, rx: number, ry: number): void => {
  if (DRAWN) return contactShadow(c, x, y, rx, ry);
  dot(c, oval(x, y, rx, ry), 'rgba(20,20,10,.3)');
};

export function drawVase(c: Ctx): void {
  shadow(c, 16, 33.4, 11, 3.6);
  part(c, 'M9.5 33Q3 25 4.6 18.6Q6 13 11 11.4V8H19V11.4Q24 13 25.4 18.6Q27 25 20.5 33Q15 35.4 9.5 33Z', '#3f8fd6', 2.6);
  line(c, 'M5.4 18.4Q15 22.6 24.6 18.4M5.6 24.2Q15 28.6 24.4 24.2', '#fff3d6', 1.8);
  for (const x of [9, 15, 21]) dot(c, oval(x, 22.6 + (x === 15 ? 1.2 : 0), 1.3, 1.3), '#ffd45a');
  part(c, oval(15, 7.4, 5.6, 2.2), '#5fa8e6', 0);
  dot(c, oval(15, 7.6, 3.6, 1.1), '#24456b');
}

const DRAW: Record<PowerKind | LostThing, (c: Ctx) => void> = {
  erba(c) {
    shadow(c, 14, 25, 9, 2.6);
    line(c, 'M14 25V9', '#4c8a3a', 2);
    for (const [x, y, s] of [[14, 21, 1], [14, 16, 0.85], [14, 11.6, 0.65]] as const)
      for (const k of [-1, 1]) part(c, `M${x} ${y}Q${x + k * 5 * s} ${y - 6 * s} ${x + k * 10 * s} ${y - 3 * s}Q${x + k * 6 * s} ${y + 2 * s} ${x} ${y}Z`, '#79c465', 1);
    for (const [x, y] of [[14, 3.4], [12, 6], [16, 6], [14, 8]] as const) part(c, oval(x, y, 2, 2), '#b98be8', 0.6);
  },
  gomitolo(c) {
    shadow(c, 14, 24.6, 9.5, 2.8);
    part(c, oval(14, 15, 9.6, 9.6), '#f0628a', 2.6);
    line(c, 'M6 12Q14 5 22 12M5 16Q14 9 23 16M8 21.6Q15 14 22.6 19', '#ffc2d4', 1.4);
    line(c, 'M9 7Q4.6 15 10 23M14 5.6Q9.6 15 15.6 24.4', '#c23a64', 1.2);
    line(c, 'M20 22Q25 25 26.6 21.6', '#f0628a', 1.8);
  },
  piuma(c) {
    part(c, 'M5 25Q3 13 13 6Q19 2 24.6 2.6Q25 9 20 15.4Q14 23 7 22.6Z', '#ffffff', 2.2);
    line(c, 'M3.4 26Q10 16 22 5', '#7d9cc4', 1.3);
    line(c, 'M9 19L8 13M13 15L12.6 9M13 16L18 15.4M9.4 20L14 20', '#a8c2e0', 1);
  },
  lucciola(c) {
    dot(c, oval(14, 17, 12, 10.4), 'rgba(255,240,120,.35)');
    part(c, oval(14, 18.6, 5.4, 6.2), '#ffe45a', 1.4);
    part(c, oval(14, 10.4, 4, 3.6), '#5b4636', 1);
    part(c, 'M12.6 12Q3 6 2.6 12Q3 17.6 11.4 15.6Z', '#eaf6ff', 0.8);
    part(c, 'M15.4 12Q25 6 25.4 12Q25 17.6 16.6 15.6Z', '#eaf6ff', 0.8);
    line(c, 'M12.6 7.4L10.6 4M15.4 7.4L17.4 4', '#5b4636', 1.1);
  },
  ombra(c) {
    dot(c, oval(14, 15, 12.4, 11.4), 'rgba(110,80,190,.32)');
    part(c, 'M5 23.4V8L10 11.4H18L23 8V23.4Q18.5 20.4 14 23.4Q9.5 26.4 5 23.4Z', '#4a3a78', 2);
    dot(c, oval(10.6, 15.6, 1.8, 2.2), '#e9dcff');
    dot(c, oval(17.4, 15.6, 1.8, 2.2), '#e9dcff');
  },
  topolino(c) {
    shadow(c, 14, 23.4, 10, 2.6);
    line(c, 'M21 20Q27 19 25 13', '#e88aa8', 1.8);
    part(c, 'M3 20.6Q5 11 14.6 11Q23 11.4 23 21Q14 24 3 20.6Z', '#b8bccb', 2);
    part(c, oval(11, 11, 3.8, 3.8), '#f2b6c6', 0.8);
    dot(c, oval(7.4, 17, 1.2, 1.4), '#2a2030');
    dot(c, oval(3.4, 20, 1.3, 1.1), '#e2607f');
  },
  sciarpa(c) {
    part(c, 'M16 14L23.6 25L18.6 26.4L12 16Z', '#e2483d', 1.4);
    line(c, 'M17.6 20L20.8 18.6M19.4 23.4L22.6 22', '#ffe9c4', 1.5);
    part(c, 'M4 11Q4 5 14 5T24 11Q24 17 14 17T4 11Z', '#e2483d', 2);
    dot(c, oval(14, 10, 5.6, 2.4), 'rgba(60,20,20,.55)');
    line(c, 'M7.6 14.4L9 16M13.4 15V17M19.4 14.8L18.6 16.4', '#ffe9c4', 1.6);
  },
  stella(c) {
    part(c, 'M14 2.4L17.4 10L25.6 10.8L19.4 16.2L21.2 24.4L14 20L6.8 24.4L8.6 16.2L2.4 10.8L10.6 10Z', '#ffd23e', 2.2);
    line(c, 'M14 6V19M7 12L20 21M21 12L8 21', 'rgba(255,255,255,.65)', 0.9);
  },
  cuscino(c) {
    shadow(c, 14, 23, 11, 3);
    part(c, 'M3 11Q14 7.4 25 11Q23.6 16 25 21.6Q14 25 3 21.6Q4.4 16 3 11Z', '#7fb8e8', 2.2);
    dot(c, oval(14, 16.4, 1.5, 1.2), '#fff3d6');
    line(c, 'M7 13.4Q14 11 21 13.4', 'rgba(255,255,255,.7)', 1.2);
  },
  lanterna(c) {
    dot(c, oval(14, 16, 11.6, 10.6), 'rgba(255,200,90,.32)');
    line(c, 'M9.6 7Q14 0.6 18.4 7', '#7a4b2a', 1.4);
    part(c, 'M8 9Q3.6 15.6 8 22H20Q24.4 15.6 20 9Z', '#ff9d3c', 2);
    line(c, 'M11 9Q8.8 15.6 11 22M17 9Q19.2 15.6 17 22', '#c95f1e', 1);
    part(c, 'M8.6 7H19.4V9.6H8.6Z', '#8a4a2a', 0);
    part(c, 'M8.6 21.6H19.4V24.2H8.6Z', '#8a4a2a', 0);
  },
};

export const LIFE_THINGS = Object.keys(DRAW) as (PowerKind | LostThing)[];
export const thingKey = (k: PowerKind | LostThing): string => `thing-${k}`;
export const drawThing = (c: Ctx, k: PowerKind | LostThing): void => DRAW[k](c);
