/**
 * Props, traps and decorations of the drawn styles. Every drawing keeps the frame size and anchor of its
 * classic counterpart (propArt.ts, hazardArt.ts, waterArt.ts), so the game code does not change.
 */

import { rnd, type Ctx } from '../canvasKit';
import { inFace, inTop } from '../isoPaint';
import type { DecoKind } from '../waterArt';
import { contactShadow, flat, INK, outline, oval, shape, stroke } from './ink';
import { THEME, tone } from './theme';

const C = { red: '#ff4d5e', redDark: '#d92f4e', gold: '#ffc928', wood: '#c9793d', woodDark: '#8f4d2a', woodLight: '#f0aa62', leaf: '#3fae3a', leafDark: '#2b8a36', fish: '#4fa8ff', cream: '#fff1da', stone: '#b9b2d8', stoneDark: '#857cae', ...THEME.props };

export function fish(c: Ctx): void {
  shape(c, 'M17 8L24.4 2.4Q22.6 8 24.4 13.6Z', C.fish);
  shape(c, 'M2 8C6 1 14 1 19.5 8C14 15 6 15 2 8Z', C.fish);
  flat(c, oval(10.5, 4.8, 3.8, 1.2), 'rgba(255,255,255,.6)');
  flat(c, oval(6.4, 7.2, 1.9, 2.2), '#fff');
  flat(c, oval(6, 7.4, 1.1, 1.4), INK);
}

export function bowl(c: Ctx, active: boolean): void {
  contactShadow(c, 17, 19, 15.5, 3.6);
  const col = active ? '#4fd06a' : '#ff6b78';
  shape(c, 'M3.5 9L7 17.5Q17 21.5 27 17.5L30.5 9Z', col, { shade: 2.4 });
  shape(c, oval(17, 9, 13.5, 4.6), active ? '#d6ffdf' : '#ffffff', { shade: 0 });
  shape(c, oval(17, 9.2, 9.8, 2.8), active ? '#a8632f' : '#8f86b8', { shade: 0, lw: 0.6 });
  if (active) for (const [x, y] of [[13, 8.4], [17, 7.6], [21, 8.6], [16, 10]] as const) flat(c, oval(x, y, 1.7, 1.2), '#e09a50');
  for (const [x, y, r] of [[17, 17, 1.8], [14.6, 14.8, 0.9], [17, 14.2, 0.9], [19.4, 14.8, 0.9]] as const) flat(c, oval(x, y, r, r * 0.85), 'rgba(255,255,255,.85)');
}

/** Cat house (exit). Locked: door shut with a padlock; open: a warm, lit doorway. */
export function kennel(c: Ctx, open: boolean): void {
  shape(c, 'M46 30L58 24V54L46 61Z', C.woodDark, { shade: 0 });
  shape(c, 'M7 29H47V61H7Z', C.wood, { shade: 0 });
  stroke(c, 'M8 40H46M8 51H46', THEME.line(0.3), 1.6);
  shape(c, 'M7 31L27 9L47 31Z', C.woodLight, { shade: 0 });
  shape(c, 'M27 4Q31 1.6 36 2L61 24Q60 29 54 32Z', C.redDark, { shade: 0 });
  stroke(c, 'M34 10L45 5.5M42 18L52.6 13.4', 'rgba(255,255,255,.35)', 2);
  outline(c, 'M4.6 31.5L27 6.5L49.4 31.5', 7.4);
  stroke(c, 'M4.6 31.5L27 6.5L49.4 31.5', C.red, 4.8);
  shape(c, 'M27 26C20.5 21 23.5 16 27 19.6C30.5 16 33.5 21 27 26Z', C.gold, { shade: 0, lw: 0.9 });
  const door = 'M17 61V45Q17 34.5 27 34.5T37 45V61Z';
  if (open) {
    shape(c, door, '#ffb52e', { shade: 0 });
    flat(c, 'M20 61V47Q20 38 27 38T34 47V61Z', '#ffe27a');
    shape(c, 'M19 61Q19 55.5 27 55.5T35 61Z', C.red, { shade: 0, lw: 0.9 });
  } else {
    shape(c, door, C.woodDark, { shade: 2.4 });
    stroke(c, 'M27 35V60', THEME.line(0.5), 1.4);
    outline(c, 'M24 49V46.6Q24 43.6 27 43.6T30 46.6V49', 3.6);
    stroke(c, 'M24 49V46.6Q24 43.6 27 43.6T30 46.6V49', '#e8e4f6', 1.6);
    shape(c, 'M22 48.5H32V56H22Z', C.gold, { shade: 1.6 });
    flat(c, oval(27, 52, 1.3, 1.6), INK);
  }
}

/** Ink outline of a unit cube or slab whose top corner is at (32, 0). */
function boxInk(c: Ctx, hz: number): void {
  outline(c, `M32 1.4L62.6 16.4V${15.6 + hz}L32 ${30.6 + hz}L1.4 ${15.6 + hz}V16.4ZM1.4 16.4L32 31.6L62.6 16.4M32 31.6V${30.6 + hz}`, 2.4);
}

export function crate(c: Ctx): void {
  for (const f of ['L', 'R'] as const)
    inFace(c, f, () => {
      c.fillStyle = tone(f === 'L' ? C.wood : C.woodDark);
      c.fillRect(0, 0, 64, 33);
      const frame = f === 'L' ? C.woodLight : '#b0653a';
      outline(c, 'M6 28L58 4M6 4L58 28', 9);
      stroke(c, 'M6 28L58 4M6 4L58 28', frame, 5.4);
      stroke(c, 'M3 3H61V30H3Z', frame, 6);
      stroke(c, 'M7 6.4H57V26.6H7Z', THEME.line(0.6), 1.4);
    });
  inTop(c, () => {
    c.fillStyle = tone(C.woodLight);
    c.fillRect(0, 0, 64, 64);
    stroke(c, 'M9 9H55V55H9ZM9 24.3H55M9 39.6H55', THEME.line(0.5), 2);
  });
  boxInk(c, 32);
}

export function mushroom(c: Ctx): void {
  contactShadow(c, 32, 27.5, 21, 5.5);
  shape(c, 'M24 18H40Q42 27 38.5 28.4H25.5Q22 27 24 18Z', C.cream);
  shape(c, 'M5 19C5 8 17 2.4 32 2.4S59 8 59 19Q56 24.4 32 24.4T5 19Z', C.red, { shade: 3 });
  for (const [x, y, rx, ry] of [[32, 8, 6, 3], [17, 12.6, 4.4, 2.6], [46.6, 12.4, 4.6, 2.6], [29, 18, 4.4, 2.2], [53, 18.4, 2.4, 1.6], [10.6, 18.6, 2.4, 1.6]] as const) flat(c, oval(x, y, rx, ry), '#fff');
}

function slab(c: Ctx, hz: number, left: string, right: string, top: () => void): void {
  for (const f of ['L', 'R'] as const)
    inFace(c, f, () => {
      c.fillStyle = tone(f === 'L' ? left : right);
      c.fillRect(0, 0, 64, hz + 1);
    }, hz);
  inTop(c, top);
}

export function raft(c: Ctx, hz: number): void {
  slab(c, hz, C.wood, C.woodDark, () => {
    c.fillStyle = tone(C.woodLight);
    c.fillRect(0, 0, 64, 64);
    stroke(c, 'M0 16H64M0 32H64M0 48H64', THEME.line(0.55), 2.2);
    outline(c, 'M13 0V64M51 0V64', 8);
    stroke(c, 'M13 0V64M51 0V64', C.cream, 5);
  });
  boxInk(c, hz);
}

/** Pale, cracked planks: reads as fragile next to the sturdy raft. */
export function crumble(c: Ctx, hz: number): void {
  slab(c, hz, '#c8a883', '#9c7c62', () => {
    c.fillStyle = tone('#ecd3ae');
    c.fillRect(0, 0, 64, 64);
    stroke(c, 'M0 16H64M0 32H64M0 48H64', THEME.line(0.3), 2);
    stroke(c, 'M14 4L22 14L16 25L27 36L21 48L30 60M46 6L40 18L50 28L43 42L51 56', INK, 2.6);
  });
  boxInk(c, hz);
}

export function lever(c: Ctx, on: boolean): void {
  contactShadow(c, 20, 38.6, 15, 4);
  const tx = on ? 32 : 8;
  outline(c, `M20 31L${tx} 12.5`, 6.4);
  stroke(c, `M20 31L${tx} 12.5`, C.cream, 3.6);
  shape(c, oval(tx, 11, 5.4, 5.4), on ? '#4fd06a' : C.red);
  flat(c, oval(tx - 1.6, 9.2, 1.7, 1.3), 'rgba(255,255,255,.8)');
  shape(c, 'M8 38Q8 28.6 20 28.6T32 38Q20 41 8 38Z', C.stone, { shade: 2.4 });
}

/** Palisade: a row of sharpened logs on each visible face. */
export function gate(c: Ctx, hz: number): void {
  const log = (x: number, base: number, col: string) => {
    const top = base - hz + 6;
    shape(c, `M${x - 5} ${base}V${top}L${x} ${top - 8}L${x + 5} ${top}V${base}Z`, col, { shade: 2, lw: 1 });
    flat(c, `M${x - 5} ${top + hz * 0.24}h10v4.5h-10ZM${x - 5} ${top + hz * 0.62}h10v4.5h-10Z`, C.cream);
    outline(c, `M${x - 5} ${top + hz * 0.24}h10m0 4.5h-10M${x - 5} ${top + hz * 0.62}h10m0 4.5h-10`, 1);
  };
  for (let i = 0; i < 3; i++) log(6.4 + i * 9.6, 18 + i * 4.8 + hz, C.wood);
  for (let i = 0; i < 3; i++) log(57.6 - i * 9.6, 18 + i * 4.8 + hz, C.woodDark);
}

export function bell(c: Ctx): void {
  shape(c, oval(12, 23.4, 2.8, 2.6), C.woodDark, { shade: 0 });
  shape(c, 'M2 21Q4.6 19 4.8 13.4Q5.4 5.4 12 5.4T19.2 13.4Q19.4 19 22 21Z', C.gold, { shade: 2.6 });
  flat(c, oval(8.8, 11.6, 1.4, 3), 'rgba(255,255,255,.8)');
  shape(c, oval(12, 3.6, 2.4, 2.2), C.red, { shade: 0 });
}

export function stone(c: Ctx): void {
  shape(c, 'M1.6 6Q2 1.6 6 1.6T10.4 6Q9 8.6 6 8.6T1.6 6Z', C.stone, { lw: 1, shade: 1.4 });
}

export function leaf(c: Ctx): void {
  shape(c, 'M1.2 3.8Q4 0 9 1.6Q7 6 1.2 3.8Z', '#8fdc4a', { lw: 0.7, shade: 0 });
}

export function plate(c: Ctx): void {
  shape(c, oval(32, 18, 20, 10), C.stoneDark, { shade: 0 });
  shape(c, oval(32, 15.4, 20, 10), '#ffd84a', { shade: 2 });
  stroke(c, oval(32, 15.4, 14.6, 7), THEME.line(0.35), 1.6);
  for (const [x, y, rx, ry] of [[32, 17, 3.8, 2.4], [27.4, 14, 1.4, 1.1], [30.4, 12.4, 1.4, 1.1], [33.6, 12.4, 1.4, 1.1], [36.6, 14, 1.4, 1.1]] as const) flat(c, oval(x, y, rx, ry), INK);
}

export function paw(c: Ctx): void {
  for (const [x, y, rx, ry] of [[10, 10.6, 4.6, 3.6], [3.8, 6, 2, 2.4], [7.8, 3.4, 2, 2.3], [12.2, 3.4, 2, 2.3], [16.2, 6, 2, 2.4]] as const) shape(c, oval(x, y, rx, ry), C.gold, { lw: 0.9, shade: 0.9 });
}

// ---------------------------------------------------------------- traps (tile top corner at (32, 26))
const PAD = 26;
export function brambles(c: Ctx): void {
  contactShadow(c, 32, PAD + 17, 27, 11);
  // Three arches of thorny stem, back to front: purple and spiky means "do not touch".
  for (const [x0, y0, cx, cy, x1, y1] of [[14, 12, 32, -26, 52, 12], [7, 18, 20, -14, 38, 23], [26, 24, 42, -12, 57, 18]] as const) {
    const at = (k: number) => [(1 - k) ** 2 * x0 + 2 * (1 - k) * k * cx + k * k * x1, PAD + (1 - k) ** 2 * y0 + 2 * (1 - k) * k * cy + k * k * y1] as const;
    for (const [k, side] of [[0.18, -1], [0.38, -1], [0.55, 1], [0.8, 1]] as const) {
      const [x, y] = at(k);
      shape(c, `M${x - 2.4} ${y + 1.4}L${x + side * 5} ${y - 5.4}L${x + 2.4} ${y + 1.4}Z`, C.cream, { lw: 1, shade: 0 });
    }
    const d = `M${x0} ${PAD + y0}Q${cx} ${PAD + cy} ${x1} ${PAD + y1}`;
    outline(c, d, 6.6);
    stroke(c, d, '#a04fc0', 4);
  }
  for (const [x, y] of [[21, 19], [44, 20], [32, 11]] as const) shape(c, oval(x, PAD + y, 3.4, 3.2), C.red, { lw: 1, shade: 1.2 });
}

export function thistles(c: Ctx): void {
  contactShadow(c, 32, PAD + 17, 22, 9);
  for (const [x, y, h] of [[32, 8, 17], [20, 16, 19], [44, 16, 18], [32, 24, 20]] as const) {
    const by = PAD + y, ty = by - h;
    outline(c, `M${x} ${by}V${ty + 4}`, 4.6);
    stroke(c, `M${x} ${by}V${ty + 4}`, C.leafDark, 2.4);
    shape(c, `M${x} ${by}L${x - 9} ${by - 5}L${x - 5} ${by - 7}L${x} ${by - 4}L${x + 5} ${by - 7}L${x + 9} ${by - 5}Z`, C.leaf, { lw: 1, shade: 0 });
    shape(c, `M${x - 6} ${ty + 2}L${x - 7} ${ty - 5}L${x - 3} ${ty - 2}L${x} ${ty - 7}L${x + 3} ${ty - 2}L${x + 7} ${ty - 5}L${x + 6} ${ty + 2}Z`, '#d85fe0', { lw: 1, shade: 0 });
    shape(c, oval(x, ty + 3.6, 5.4, 4), C.leafDark, { lw: 1, shade: 1.4 });
  }
}

export function mud(c: Ctx): void {
  c.save();
  c.translate(0, PAD);
  shape(c, 'M6 16C6 8 20 9 27 5.6S46 5 52 10S61 20 48 23.6S34 29 24 26.6S6 24 6 16Z', '#7a4a34', { shade: 0 });
  flat(c, 'M12 16C12 11 22 12 29 9.4S44 9 48 12.6S52 19 43 20.8S32 24 25 22.6S12 21 12 16Z', '#5d3428');
  for (const [x, y, r] of [[22, 16, 3], [38, 13, 2.2], [35, 20, 2.6]] as const) {
    shape(c, oval(x, y, r, r * 0.8), '#9a6448', { lw: 0.8, shade: 0 });
    flat(c, oval(x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.25), '#fff');
  }
  c.restore();
}

// ---------------------------------------------------------------- decorations (64 × 48, anchored at (32, 40))
const flower = (c: Ctx, x: number, y: number, col: string) => {
  for (let i = 0; i < 5; i++) shape(c, oval(x + Math.cos(i * 1.257) * 2.6, y + Math.sin(i * 1.257) * 2.6, 1.9, 1.9), col, { lw: 0.6, shade: 0 });
  flat(c, oval(x, y, 1.7, 1.7), C.gold);
};
const tuft = (c: Ctx, col: string) => {
  for (const [a, b] of [[-6, -8], [6, -8], [0, -12]] as const) shape(c, `M${32 + a * 0.3 - 2.6} 40Q${32 + a} ${40 + b * 0.6} ${32 + a * 1.2} ${40 + b}Q${35 + a} ${40 + b * 0.5} ${32 + a * 0.3 + 2.6} 40Z`, col, { lw: 1, shade: 0 });
};

const DECOS: Record<DecoKind, (c: Ctx, r: () => number) => void> = {
  ciuffo: (c) => tuft(c, C.leaf),
  fiori: (c, r) => {
    tuft(c, C.leaf);
    flower(c, 25, 29, r() < 0.5 ? C.red : '#c66bff');
    flower(c, 38, 26, '#fff');
  },
  felce: (c) => {
    contactShadow(c, 32, 40, 13, 4);
    shape(c, 'M19 38C13 30 21 23 25 27C26 17 39 17 39 26C46 23 51 32 45 38Q32 43 19 38Z', C.leafDark, { shade: 3 });
    for (const [x, y] of [[25, 33], [34, 26], [40, 34]] as const) shape(c, oval(x, y, 1.9, 1.9), C.red, { lw: 0.6, shade: 0 });
  },
  canne: (c, r) => {
    for (const [x, h] of [[26, 17], [38, 19], [32, 25]] as const) {
      const top = 40 - h - r() * 3;
      outline(c, `M${x} 40V${top}`, 3.8);
      stroke(c, `M${x} 40V${top}`, C.leaf, 1.8);
      shape(c, `M${x - 2.2} ${top + 1}Q${x} ${top - 3} ${x + 2.2} ${top + 1}V${top + 7}Q${x} ${top + 10} ${x - 2.2} ${top + 7}Z`, C.wood, { lw: 1, shade: 0 });
    }
  },
  sassi: (c) => {
    shape(c, 'M22 40Q21 33 28 33T35 40Q28 43 22 40Z', C.stone, { lw: 1 });
    shape(c, 'M34 41.6Q34 37 38.4 37T43 41.6Q38 43.6 34 41.6Z', '#d6d0ec', { lw: 1, shade: 1.2 });
  },
  ninfee: (c) => {
    shape(c, 'M27 41L38 36.4A13 6 0 1 0 39.4 43Z', '#4fc65a', { lw: 1, shade: 1.6 });
    shape(c, 'M21 38Q19 32 23 33.6Q25 28 27.6 33.6Q32 32 30 38Q25.6 40.6 21 38Z', '#ff9ac8', { lw: 0.9, shade: 0 });
    flat(c, oval(25.6, 36.8, 2, 1.3), C.gold);
  },
};
export const deco = (c: Ctx, kind: DecoKind, seed: number): void => DECOS[kind](c, rnd(seed));

