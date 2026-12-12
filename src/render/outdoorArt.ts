/**
 * Procedural outdoor art (grass, soil, rock, water, props, enemies), drawn with Canvas 2D.
 * Everything is in game px on the iso grid: a tile top is a 64 × 32 diamond, a block is 32 px tall.
 * Block textures: top corner of the top face at (32, BLOCK_PAD), so tufts of grass can stick out above.
 * Registration as Phaser textures lives in render/outdoorTextures.ts.
 */
import { TILE_H, TILE_W, TILE_Z } from '../config';
import type { EnemyType, Material } from '../level/schema';
import { css, ell, hashStr, OUTLINE, pick, poly, rnd, rrect, speck, TAU, type Ctx, type Pen, type Pt, type Rng } from './canvasKit';

/** Headroom above a block's top face, px (grass blades, flowers). */
export const BLOCK_PAD = 12;
/** Height of a block texture, px. */
export const BLOCK_TEX_H = TILE_H + TILE_Z + BLOCK_PAD;

// ---------------------------------------------------------------- iso cube geometry
/** Top-face space (U, V ∈ 0..64) → screen px, with the top corner at (32, 0). */
const T = (U: number, V: number): Pt => [0.5 * U - 0.5 * V + 32, 0.25 * U + 0.25 * V];
type Face = 'L' | 'R';

function pathTop(c: Ctx): void {
  poly(c, [[32, 0], [64, 16], [32, 32], [0, 16]]);
}
function pathFace(c: Ctx, f: Face, hz: number): void {
  if (f === 'L') poly(c, [[0, 16], [32, 32], [32, 32 + hz], [0, 16 + hz]]);
  else poly(c, [[32, 32], [64, 16], [64, 16 + hz], [32, 32 + hz]]);
}
/** Draws `fn` in top-face space, clipped to the diamond. */
function inTop(c: Ctx, fn: () => void): void {
  c.save();
  pathTop(c);
  c.clip();
  c.transform(0.5, 0.25, -0.5, 0.25, 32, 0);
  fn();
  c.restore();
}
/** Face space: x 0..64 along the edge (L: back → front, R: front → back), y 0..hz downwards. */
function inFace(c: Ctx, f: Face, fn: () => void, hz = TILE_Z): void {
  c.save();
  pathFace(c, f, hz);
  c.clip();
  if (f === 'L') c.transform(0.5, 0.25, 0, 1, 0, 16);
  else c.transform(0.5, -0.25, 0, 1, 32, 32);
  fn();
  c.restore();
}
/** Light from the upper left: the left face is a little darker than the top, the right one much darker. */
function shadeFace(c: Ctx, f: Face, hz = TILE_Z): void {
  pathFace(c, f, hz);
  c.fillStyle = f === 'L' ? 'rgba(18,22,40,0.13)' : 'rgba(18,22,40,0.36)';
  c.fill();
  const g = c.createLinearGradient(0, 16, 0, 32 + hz);
  g.addColorStop(0, 'rgba(10,12,20,0)');
  g.addColorStop(1, 'rgba(10,12,20,0.22)');
  pathFace(c, f, hz);
  c.fillStyle = g;
  c.fill();
}
function topLight(c: Ctx): void {
  const g = c.createLinearGradient(8, 4, 56, 30);
  g.addColorStop(0, 'rgba(255,250,220,0.13)');
  g.addColorStop(1, 'rgba(20,30,40,0.08)');
  pathTop(c);
  c.fillStyle = g;
  c.fill();
}
/** Sunlit front lip of hard materials. */
function lip(c: Ctx, a: number): void {
  c.strokeStyle = `rgba(255,252,225,${a})`;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0.8, 16.3);
  c.lineTo(32, 31.5);
  c.lineTo(63.2, 16.3);
  c.stroke();
}
function wavyLine(c: Ctx, y: (u: number) => number, step = 2): void {
  c.beginPath();
  for (let u = 0; u <= 64; u += step) (u ? c.lineTo(u, y(u)) : c.moveTo(u, y(u)));
  c.stroke();
}

// ---------------------------------------------------------------- side textures (face space 64 × 32)
type Painter = (c: Ctx, r: Rng) => void;
type Rgb = [number, number, number];

const sideSoil: Painter = (c, r) => {
  const g = c.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#7b5535');
  g.addColorStop(1, '#583b24');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 16; i++) {
    c.fillStyle = pick(r, ['rgba(40,25,12,.25)', 'rgba(150,108,66,.22)', 'rgba(90,60,35,.3)']);
    c.fillRect(r() * 72 - 8, r() * 32, 10 + r() * 22, 1 + r() * 2);
  }
  speck(c, r, 180, 0, 0, 64, 32, ['#8c6642', '#4a301c', '#6b4a2c', '#a07a52'], 0.6, 1.5);
  for (let i = 0; i < 6; i++) {
    const x = 4 + r() * 56, y = 7 + r() * 23, rx = 2 + r() * 3.4, ry = 1.2 + r() * 1.8;
    ell(c, x + 0.5, y + 0.8, rx, ry, 'rgba(30,18,8,.45)');
    ell(c, x, y, rx, ry, pick(r, ['#8d8a82', '#a19a8c', '#7a756c', '#b0a48e']));
    ell(c, x - rx * 0.3, y - ry * 0.35, rx * 0.5, ry * 0.4, 'rgba(255,255,255,.28)');
  }
  c.strokeStyle = 'rgba(205,175,125,.42)';
  c.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    let x = r() * 64, y = 3 + r() * 6;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 7;
      y += 1 + r() * 2.2;
      c.lineTo(x, y);
    }
    c.stroke();
  }
};

function sideRock(c: Ctx, r: Rng, base: Rgb = [132, 132, 124]): void {
  c.fillStyle = css(base);
  c.fillRect(0, 0, 64, 32);
  let y = -r() * 4;
  while (y < 32) {
    const h = 5 + r() * 8, tone = 0.82 + r() * 0.26, shift = (r() - 0.5) * 6;
    c.fillStyle = css(base, tone);
    c.fillRect(0, y, 64, h);
    speck(c, r, 40, 0, y, 64, h, ['rgba(255,255,255,.12)', 'rgba(0,0,0,.14)', 'rgba(90,80,60,.15)'], 0.6, 1.6);
    c.strokeStyle = 'rgba(28,28,26,.55)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(0, y + h);
    for (let x = 0; x <= 64; x += 4) c.lineTo(x, y + h + Math.sin(x * 0.3 + shift) * 0.6 + (r() - 0.5) * 0.8);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,248,.16)';
    c.beginPath();
    c.moveTo(0, y + h + 1.2);
    c.lineTo(64, y + h + 1.2);
    c.stroke();
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      let x = r() * 64;
      c.strokeStyle = 'rgba(30,30,28,.5)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(x, y + 0.5);
      for (let s = 1; s <= 3; s++) {
        x += (r() - 0.5) * 3;
        c.lineTo(x, y + (h * s) / 3);
      }
      c.stroke();
    }
    y += h;
  }
  for (let i = 0; i < 4; i++) {
    const x = r() * 64, yy = r() * 32;
    for (let k = 0; k < 5; k++)
      ell(c, x + (r() - 0.5) * 4, yy + (r() - 0.5) * 3, 0.8 + r(), 0.7 + r() * 0.6, pick(r, ['rgba(186,196,96,.55)', 'rgba(214,160,70,.45)', 'rgba(150,170,110,.5)']));
  }
}

const sideSandstone: Painter = (c, r) => {
  let y = 0;
  const tones = ['#d9b77a', '#ccaa6e', '#e2c38a', '#c49e62', '#d4b073'];
  while (y < 32) {
    const h = 2 + r() * 5;
    c.fillStyle = pick(r, tones);
    c.fillRect(0, y, 64, h + 0.5);
    c.fillStyle = 'rgba(120,85,40,.25)';
    c.fillRect(0, y + h - 0.4, 64, 0.6);
    y += h;
  }
  speck(c, r, 160, 0, 0, 64, 32, ['rgba(255,245,215,.4)', 'rgba(120,85,40,.35)', 'rgba(90,70,40,.3)'], 0.5, 1.2);
  for (let i = 0; i < 3; i++) ell(c, r() * 64, 8 + r() * 20, 1.4 + r() * 2, 1 + r(), 'rgba(150,140,125,.8)');
};

// ---------------------------------------------------------------- bands: top strip of a capped block's sides
const bandGrass: Painter = (c, r) => {
  const pts: Pt[] = [[0, 0], [64, 0]];
  for (let x = 64; x >= 0; x -= 2) pts.push([x, 4 + r() * 4 + (r() < 0.15 ? 3 : 0)]);
  poly(c, pts.map(([x, y]) => [x, y + 1.6] as Pt), 'rgba(25,15,6,.38)');
  poly(c, pts, '#4f8a2c');
  speck(c, r, 70, 0, 0, 64, 7, ['#3f7424', '#62a03a', '#2f5e1c'], 0.6, 1.4);
  c.fillStyle = '#86bd4c';
  c.fillRect(0, 0, 64, 1.5);
  c.strokeStyle = 'rgba(225,200,150,.4)';
  c.lineWidth = 0.5;
  for (let i = 0; i < 10; i++) {
    const x = r() * 64, y = 6 + r() * 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 3, y + 2 + r() * 3);
    c.stroke();
  }
};
const bandPath: Painter = (c, r) => {
  c.fillStyle = '#9c7650';
  c.fillRect(0, 0, 64, 3.2);
  c.fillStyle = 'rgba(25,15,6,.3)';
  c.fillRect(0, 3.2, 64, 1.2);
  speck(c, r, 40, 0, 0, 64, 3, ['#b48c60', '#7e5c3a'], 0.6, 1.2);
};
const bandGravel: Painter = (c, r) => {
  c.fillStyle = '#7f776a';
  c.fillRect(0, 0, 64, 5.5);
  for (let i = 0; i < 80; i++) ell(c, r() * 64, r() * 5.2, 0.8 + r() * 1.2, 0.6 + r() * 0.8, pick(r, ['#9b9385', '#6c655a', '#b2a998', '#857c6e', '#a69a84']));
  c.fillStyle = 'rgba(25,15,6,.35)';
  c.fillRect(0, 5.5, 64, 1.3);
};
const bandCobble: Painter = (c, r) => {
  c.fillStyle = '#4a4238';
  c.fillRect(0, 0, 64, 7);
  let x = -r() * 6;
  while (x < 64) {
    const w = 8 + r() * 6;
    c.fillStyle = pick(r, ['#9b968c', '#8a857b', '#a8a090', '#7f7a72']);
    rrect(c, x + 0.6, 0.4, w - 1.2, 6, 2.2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.2)';
    c.fillRect(x + 1.5, 0.8, w - 3, 1);
    x += w;
  }
  c.fillStyle = 'rgba(25,15,6,.35)';
  c.fillRect(0, 7, 64, 1.3);
};
const bandPlanks: Painter = (c) => {
  const g = c.createLinearGradient(0, 0, 0, 7);
  g.addColorStop(0, '#a06d42');
  g.addColorStop(1, '#7a4f2c');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 7);
  c.strokeStyle = 'rgba(60,35,18,.35)';
  c.lineWidth = 0.5;
  for (let k = 0; k < 3; k++) wavyLine(c, (x) => 1.5 + k * 1.8 + Math.sin(x * 0.2 + k) * 0.4, 6);
  c.fillStyle = 'rgba(255,240,210,.25)';
  c.fillRect(0, 0, 64, 0.8);
  c.fillStyle = 'rgba(20,10,4,.45)';
  c.fillRect(0, 7, 64, 2);
  for (const px of [6, 38]) {
    const gg = c.createLinearGradient(px, 0, px + 6, 0);
    gg.addColorStop(0, '#6e4527');
    gg.addColorStop(1, '#4e301a');
    c.fillStyle = gg;
    c.fillRect(px, 7, 6, 25);
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.fillRect(px + 6, 9, 1.5, 23);
  }
  c.fillStyle = '#c9c2b4';
  for (const px of [3, 30, 58]) ell(c, px, 3.5, 0.7, 0.7, '#c9c2b4');
};
const bandFlag: Painter = (c, r) => {
  c.fillStyle = '#9a958a';
  c.fillRect(0, 0, 64, 4);
  c.fillStyle = 'rgba(255,255,255,.22)';
  c.fillRect(0, 0, 64, 0.9);
  c.strokeStyle = 'rgba(30,30,28,.5)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(20 + r() * 10, 0);
  c.lineTo(22 + r() * 10, 4);
  c.moveTo(44 + r() * 10, 0);
  c.lineTo(46 + r() * 8, 4);
  c.stroke();
  c.fillStyle = 'rgba(25,15,6,.35)';
  c.fillRect(0, 4, 64, 1.3);
};
const bandMoss: Painter = (c, r) => {
  for (let i = 0; i < 22; i++) ell(c, r() * 64, r() * 3, 2 + r() * 3, 1.4 + r() * 1.6, pick(r, ['#5d8f34', '#6fa23e', '#4b7a2a']));
  c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = r() * 64, l = 3 + r() * 10;
    c.strokeStyle = pick(r, ['#567f30', '#4b7a2a', '#6d9a3c']);
    c.lineWidth = 1.4 + r() * 1.6;
    c.beginPath();
    c.moveTo(x, 1);
    c.lineTo(x + (r() - 0.5) * 1.5, 1 + l);
    c.stroke();
  }
  c.lineCap = 'butt';
  speck(c, r, 30, 0, 0, 64, 3, ['#9cc85a', '#3e6a22'], 0.6, 1.2);
};
/** Darker, algae-streaked foot of a column standing in water. */
const wetBand: Painter = (c, r) => {
  const g = c.createLinearGradient(0, 16, 0, 32);
  g.addColorStop(0, 'rgba(14,34,40,0)');
  g.addColorStop(1, 'rgba(14,34,40,.5)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 14; i++) {
    const x = r() * 64, l = 2 + r() * 5;
    c.fillStyle = pick(r, ['rgba(70,110,50,.5)', 'rgba(50,90,60,.55)', 'rgba(90,120,60,.4)']);
    c.fillRect(x, 32 - l, 0.8 + r() * 1.4, l);
  }
  c.fillStyle = 'rgba(200,240,240,.18)';
  c.fillRect(0, 24.5, 64, 0.7);
};

// ---------------------------------------------------------------- top textures (top space 64 × 64)
function topGrass(c: Ctx, r: Rng, dark = false): void {
  c.fillStyle = dark ? '#5a9532' : '#6aa53a';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 26; i++)
    ell(c, r() * 64, r() * 64, 5 + r() * 10, 4 + r() * 8, pick(r, ['rgba(124,184,72,.45)', 'rgba(70,130,40,.45)', 'rgba(156,172,62,.33)', 'rgba(50,110,40,.4)']));
  speck(c, r, 520, 0, 0, 64, 64, ['#8cc455', '#4d8a2c', '#a8cf6a', '#3f7a28', '#79b046'], 0.6, 1.3);
}
const topDirt: Painter = (c, r) => {
  c.fillStyle = '#7d5a3a';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 18; i++) ell(c, r() * 64, r() * 64, 4 + r() * 9, 3 + r() * 7, pick(r, ['rgba(150,110,70,.35)', 'rgba(60,40,22,.3)']));
  speck(c, r, 400, 0, 0, 64, 64, ['#a07a52', '#5a3c24', '#8c6642'], 0.6, 1.4);
};
const topPath: Painter = (c, r) => {
  c.fillStyle = '#ac8759';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 20; i++) ell(c, r() * 64, r() * 64, 4 + r() * 10, 3 + r() * 8, pick(r, ['rgba(196,160,110,.35)', 'rgba(120,88,52,.3)']));
  c.fillStyle = 'rgba(255,240,205,.12)';
  c.fillRect(0, 18, 64, 7);
  c.fillRect(0, 39, 64, 7);
  speck(c, r, 420, 0, 0, 64, 64, ['#c29c6c', '#8a6640', '#b89064', '#76563a'], 0.6, 1.4);
  for (let i = 0; i < 22; i++) {
    const x = r() * 64, y = r() * 64, s = 0.8 + r() * 1.6;
    ell(c, x + 0.5, y + 0.5, s, s * 0.8, 'rgba(50,30,15,.4)');
    ell(c, x, y, s, s * 0.8, pick(r, ['#a49a88', '#8e8676', '#bdb29c']));
  }
  for (let i = 0; i < 14; i++) {
    const e = r() < 0.5;
    const x = e ? r() * 64 : r() < 0.5 ? r() * 7 : 57 + r() * 7;
    const y = e ? (r() < 0.5 ? r() * 7 : 57 + r() * 7) : r() * 64;
    ell(c, x, y, 2 + r() * 3, 2 + r() * 3, pick(r, ['#6aa53a', '#5a9532', '#7cb446']));
  }
};
const topCobble: Painter = (c, r) => {
  c.fillStyle = '#4c4439';
  c.fillRect(0, 0, 64, 64);
  speck(c, r, 120, 0, 0, 64, 64, ['#5f8a34', '#3e3529', '#6b9a3a'], 0.8, 1.6);
  for (let row = 0; row < 5; row++) {
    const v0 = row * 12.8;
    let u = -r() * 8;
    while (u < 64) {
      const w = 10 + r() * 5;
      const col = pick(r, ['#9b968c', '#8a857b', '#a8a090', '#7f7a72', '#b3aa98', '#948a7a']);
      rrect(c, u + 1.2, v0 + 1.6, w - 2, 10.2, 4);
      c.fillStyle = 'rgba(25,20,15,.55)';
      c.fill();
      rrect(c, u + 0.8, v0 + 1, w - 2, 10.2, 4);
      c.fillStyle = col;
      c.fill();
      ell(c, u + w * 0.42, v0 + 4.6, w * 0.3, 2.4, 'rgba(255,255,245,.2)');
      ell(c, u + w * 0.6, v0 + 8.6, w * 0.3, 1.6, 'rgba(0,0,0,.12)');
      u += w;
    }
  }
  for (let i = 0; i < 40; i++) ell(c, r() * 64, Math.round(r() * 5) * 12.8 + (r() - 0.5) * 1.2, 0.8 + r(), 0.6, 'rgba(110,160,60,.7)');
};
const topGravel: Painter = (c, r) => {
  c.fillStyle = '#7a7266';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 560; i++) {
    const x = r() * 66 - 1, y = r() * 66 - 1, rx = 0.9 + r() * 1.4, ry = 0.8 + r() * 1.1, rot = r() * 3;
    ell(c, x + 0.5, y + 0.6, rx, ry, 'rgba(30,25,20,.35)', rot);
    ell(c, x, y, rx, ry, pick(r, ['#9b9385', '#6c655a', '#b2a998', '#857c6e', '#a69a84', '#c2b8a4', '#8a8478']), rot);
  }
  speck(c, r, 120, 0, 0, 64, 64, ['rgba(255,255,255,.35)'], 0.5, 0.9);
};
const topSand: Painter = (c, r) => {
  const g = c.createLinearGradient(0, 0, 64, 64);
  g.addColorStop(0, '#e8d29d');
  g.addColorStop(1, '#dbc188');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  speck(c, r, 420, 0, 0, 64, 64, ['#f4e4bc', '#c8a870', '#d8bc86', '#b8986a'], 0.5, 1.1);
  for (let k = 0; k < 10; k++) {
    const v = k * 6.8 + r() * 2, ph = r() * 6;
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(176,140,88,.38)';
    wavyLine(c, (u) => v + Math.sin(u * 0.18 + ph) * 1.6);
    c.strokeStyle = 'rgba(255,250,228,.45)';
    wavyLine(c, (u) => v - 1.2 + Math.sin(u * 0.18 + ph) * 1.6);
  }
  const sx = 14 + r() * 36, sy = 14 + r() * 36;
  ell(c, sx, sy, 3, 2.4, '#f6e2d0');
  c.strokeStyle = 'rgba(190,140,120,.8)';
  c.lineWidth = 0.5;
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.moveTo(sx, sy + 2);
    c.lineTo(sx + k * 1.2, sy - 2);
    c.stroke();
  }
};
function topRock(c: Ctx, r: Rng, base: Rgb = [138, 140, 134]): void {
  c.fillStyle = css(base);
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 14; i++)
    ell(c, r() * 64, r() * 64, 5 + r() * 12, 4 + r() * 9, pick(r, ['rgba(255,255,250,.1)', 'rgba(0,0,0,.1)', 'rgba(120,110,90,.14)']), r() * 3);
  speck(c, r, 380, 0, 0, 64, 64, ['rgba(255,255,255,.18)', 'rgba(0,0,0,.18)', 'rgba(110,100,80,.2)'], 0.6, 1.5);
  for (let k = 0; k < 3; k++) {
    let x = r() * 64, y = r() * 64;
    const pts: Pt[] = [[x, y]];
    for (let s = 0; s < 6; s++) {
      x += (r() - 0.5) * 16;
      y += (r() - 0.5) * 16;
      pts.push([x, y]);
    }
    const stroke = (dx: number, col: string, w: number) => {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      pts.forEach(([a, b], i) => (i ? c.lineTo(a + dx, b + dx) : c.moveTo(a + dx, b + dx)));
      c.stroke();
    };
    stroke(1, 'rgba(255,255,245,.2)', 1.4);
    stroke(0, 'rgba(30,30,28,.6)', 1.1);
  }
  for (let i = 0; i < 6; i++) {
    const x = r() * 64, y = r() * 64;
    const col = pick(r, ['rgba(190,200,96,.7)', 'rgba(222,160,64,.6)', 'rgba(170,186,120,.65)']);
    for (let k = 0; k < 7; k++) ell(c, x + (r() - 0.5) * 6, y + (r() - 0.5) * 6, 0.8 + r() * 1.2, 0.8 + r(), col);
  }
  c.strokeStyle = 'rgba(255,255,240,.22)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(64, 0);
  c.lineTo(64, 64);
  c.lineTo(0, 64);
  c.stroke();
}
const topMoss: Painter = (c, r) => {
  topRock(c, r, [126, 130, 122]);
  for (let k = 0; k < 7; k++) {
    const x = r() * 64, y = r() * 64, n = 12 + r() * 14;
    for (let i = 0; i < n; i++) ell(c, x + (r() - 0.5) * 18, y + (r() - 0.5) * 18, 2 + r() * 3.5, 2 + r() * 3, pick(r, ['#5d8f34', '#6fa23e', '#4b7a2a', '#7aad45']));
    for (let i = 0; i < n; i++) ell(c, x + (r() - 0.5) * 16, y + (r() - 0.5) * 16, 0.6 + r(), 0.6 + r(), 'rgba(190,230,120,.6)');
  }
};
const topFlag: Painter = (c, r) => {
  c.fillStyle = '#5d9636';
  c.fillRect(0, 0, 64, 64);
  speck(c, r, 300, 0, 0, 64, 64, ['#7cb446', '#467a26', '#8cc455'], 0.6, 1.3);
  const P: Pt[][] = [];
  for (let j = 0; j <= 3; j++) {
    const row: Pt[] = [];
    for (let i = 0; i <= 3; i++) {
      const eu = i === 0 || i === 3, ev = j === 0 || j === 3;
      row.push([(i * 64) / 3 + (eu ? 0 : (r() - 0.5) * 9), (j * 64) / 3 + (ev ? 0 : (r() - 0.5) * 9)]);
    }
    P.push(row);
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const q: Pt[] = [P[j]![i]!, P[j]![i + 1]!, P[j + 1]![i + 1]!, P[j + 1]![i]!];
      const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
      const ins = q.map(([x, y]) => [x + (cx - x) * 0.12, y + (cy - y) * 0.12] as Pt);
      poly(c, ins.map(([x, y]) => [x + 1, y + 1.2] as Pt), 'rgba(25,20,15,.45)');
      const base = pick<Rgb>(r, [[168, 162, 150], [150, 146, 138], [178, 168, 150], [140, 138, 132]]);
      const g = c.createLinearGradient(cx - 10, cy - 10, cx + 10, cy + 10);
      g.addColorStop(0, css(base, 1.1));
      g.addColorStop(1, css(base, 0.9));
      poly(c, ins, g);
      speck(c, r, 30, cx - 8, cy - 8, 16, 16, ['rgba(255,255,255,.18)', 'rgba(0,0,0,.15)'], 0.6, 1.3);
      if (r() < 0.4) {
        c.strokeStyle = 'rgba(30,30,28,.5)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(ins[0]![0] + 3, ins[0]![1] + 3);
        c.lineTo(cx + (r() - 0.5) * 6, cy + (r() - 0.5) * 6);
        c.stroke();
      }
    }
};
/** Frozen pond surface: pale blue, glossy streaks, white cracks. */
const topIce: Painter = (c, r) => {
  const g = c.createLinearGradient(0, 0, 64, 64);
  g.addColorStop(0, '#d8f0fa');
  g.addColorStop(0.5, '#b4dcee');
  g.addColorStop(1, '#9cc8e0');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 10; i++) ell(c, r() * 64, r() * 64, 6 + r() * 12, 3 + r() * 6, pick(r, ['rgba(255,255,255,.25)', 'rgba(120,170,200,.18)']), r() * 3);
  c.strokeStyle = 'rgba(255,255,255,.55)';
  c.lineWidth = 1.6;
  for (let k = 0; k < 3; k++) {
    const u = 6 + r() * 40;
    c.beginPath();
    c.moveTo(u, 4 + r() * 8);
    c.lineTo(u + 14 + r() * 8, 50 + r() * 10);
    c.stroke();
  }
  for (let k = 0; k < 4; k++) {
    let x = r() * 64, y = r() * 64;
    c.strokeStyle = 'rgba(255,255,255,.8)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (r() - 0.5) * 18;
      y += (r() - 0.5) * 18;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  speck(c, r, 60, 0, 0, 64, 64, ['rgba(255,255,255,.9)'], 0.4, 0.8);
};
const bandIce: Painter = (c, r) => {
  c.fillStyle = 'rgba(200,236,250,.9)';
  c.fillRect(0, 0, 64, 5);
  for (let i = 0; i < 9; i++) {
    const x = r() * 64, len = 3 + r() * 6;
    poly(c, [[x - 1.6, 4], [x + 1.6, 4], [x, 4 + len]], 'rgba(220,244,252,.85)');
  }
};
/** Wet mud: dark, glossy puddles, paw prints. */
const topMudGround: Painter = (c, r) => {
  c.fillStyle = '#5a3e26';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 16; i++) ell(c, r() * 64, r() * 64, 5 + r() * 9, 4 + r() * 7, pick(r, ['rgba(40,26,14,.45)', 'rgba(110,80,50,.3)']));
  for (let i = 0; i < 4; i++) {
    const x = r() * 64, y = r() * 64, rx = 5 + r() * 7, ry = 3 + r() * 4;
    ell(c, x, y, rx, ry, 'rgba(70,60,50,.8)');
    ell(c, x - rx * 0.3, y - ry * 0.3, rx * 0.5, ry * 0.3, 'rgba(200,210,220,.3)');
  }
  for (let i = 0; i < 3; i++) {
    const x = 8 + r() * 48, y = 8 + r() * 48;
    ell(c, x, y, 2.2, 1.8, 'rgba(30,18,8,.6)');
    for (let k = 0; k < 4; k++) ell(c, x - 2.4 + k * 1.6, y - 2.6 - (k % 3 === 0 ? 0 : 0.7), 0.8, 0.7, 'rgba(30,18,8,.6)');
  }
  speck(c, r, 200, 0, 0, 64, 64, ['#6e5034', '#3e2a18', 'rgba(255,255,255,.2)'], 0.5, 1.2);
};
const bandMud: Painter = (c, r) => {
  c.fillStyle = '#4a3220';
  c.fillRect(0, 0, 64, 4);
  for (let i = 0; i < 7; i++) {
    const x = r() * 64, len = 2 + r() * 5;
    c.fillStyle = 'rgba(74,50,32,.9)';
    rrect(c, x - 1.4, 2, 2.8, len + 2, 1.4);
    c.fill();
  }
};

const topPlanks: Painter = (c, r) => {
  const w = 64 / 5;
  for (let i = 0; i < 5; i++) {
    const v = i * w;
    const base = pick<Rgb>(r, [[154, 106, 64], [140, 94, 55], [163, 116, 74], [147, 99, 59]]);
    const g = c.createLinearGradient(0, v, 0, v + w);
    g.addColorStop(0, css(base, 1.12));
    g.addColorStop(0.5, css(base));
    g.addColorStop(1, css(base, 0.85));
    c.fillStyle = g;
    c.fillRect(0, v, 64, w);
    c.strokeStyle = 'rgba(70,40,20,.3)';
    c.lineWidth = 0.7;
    for (let k = 0; k < 4; k++) {
      const y = v + 2 + k * 2.6 + r();
      wavyLine(c, (u) => y + Math.sin(u * 0.12 + k + i) * 0.7, 4);
    }
    if (r() < 0.5) {
      const ku = 10 + r() * 44;
      ell(c, ku, v + w / 2, 2.4, 1.6, 'rgba(70,40,20,.5)');
      ell(c, ku, v + w / 2, 1.2, 0.8, 'rgba(40,22,10,.6)');
    }
    if (r() < 0.5) {
      c.fillStyle = '#3a2414';
      c.fillRect(18 + r() * 28, v, 1, w);
    }
    for (const u of [5, 59]) for (const dv of [3.4, w - 3.4]) ell(c, u, v + dv, 0.8, 0.8, '#cfc8b8');
    c.fillStyle = '#3a2414';
    c.fillRect(0, v + w - 0.7, 64, 1.4);
  }
  speck(c, r, 120, 0, 0, 64, 64, ['rgba(255,240,210,.18)', 'rgba(40,24,12,.2)'], 0.6, 1.4);
};

// ---------------------------------------------------------------- screen-space dressing
function blades(c: Ctx, r: Rng, n: number, lmin: number, lmax: number, cols: readonly string[], edge = false): void {
  const items: [number, number, number, number, string, number][] = [];
  for (let i = 0; i < n; i++) {
    let U = 3 + r() * 58, V = 3 + r() * 58;
    if (edge) {
      if (r() < 0.5) U = r() < 0.5 ? 2 + r() * 6 : 56 + r() * 6;
      else V = r() < 0.5 ? 2 + r() * 6 : 56 + r() * 6;
    }
    const [x, y] = T(U, V);
    items.push([x, y, lmin + r() * (lmax - lmin), (r() - 0.5) * 3, pick(r, cols), 0.7 + r() * 0.5]);
  }
  items.sort((a, b) => a[1] - b[1]);
  c.lineCap = 'round';
  for (const [x, y, l, lean, col, w] of items) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + lean * 0.3, y - l * 0.6, x + lean, y - l);
    c.stroke();
  }
  c.lineCap = 'butt';
}
function flowers(c: Ctx, r: Rng, n: number): void {
  for (let i = 0; i < n; i++) {
    const [x, y0] = T(6 + r() * 52, 6 + r() * 52);
    const y = y0 - 1.5 - r() * 2;
    c.strokeStyle = '#3f7a28';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y);
    c.stroke();
    const col = pick(r, ['#ffffff', '#ffffff', '#ffd84a', '#c9a4f0', '#ff8a7a']);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      ell(c, x + Math.cos(a) * 1.1, y + Math.sin(a) * 0.7, 0.8, 0.6, col);
    }
    ell(c, x, y, 0.6, 0.5, col === '#ffd84a' ? '#b86a20' : '#f2b830');
  }
}
/** Grass hanging over the two visible front edges. */
function overhang(c: Ctx, r: Rng): void {
  const edges: [Pt, Pt][] = [[[0, 16], [32, 32]], [[32, 32], [64, 16]]];
  c.lineCap = 'round';
  for (const [[ax, ay], [bx, by]] of edges) {
    for (let t = 0; t <= 1; t += 0.028) {
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      c.strokeStyle = pick(r, ['#4f8a2c', '#3f7424', '#62a03a', '#6faa40']);
      c.lineWidth = 0.8 + r() * 0.5;
      const down = r() < 0.55;
      const l = down ? 1.5 + r() * 3.5 : 1.5 + r() * 2.5;
      c.beginPath();
      c.moveTo(x, y - 0.4);
      c.lineTo(x + (r() - 0.5) * 2, down ? y + l : y - l);
      c.stroke();
    }
  }
  c.lineCap = 'butt';
}

// ---------------------------------------------------------------- materials
export type BodyKind = 'terra' | 'roccia' | 'arenaria';
const BODIES: Record<BodyKind, { side: Painter; top: Painter }> = {
  terra: { side: sideSoil, top: topDirt },
  roccia: { side: (c, r) => sideRock(c, r), top: (c, r) => topRock(c, r) },
  arenaria: {
    side: sideSandstone,
    top: (c, r) => {
      topSand(c, r);
      c.fillStyle = 'rgba(120,80,30,.15)';
      c.fillRect(0, 0, 64, 64);
    },
  },
};
const GREENS = ['#4d8a2c', '#3f7a28', '#79b046', '#8cc455', '#a8cf6a'];

interface MaterialArt {
  top: Painter;
  band: Painter | null;
  /** Block right under the surface one; deeper blocks use deepBody(). */
  body: BodyKind;
  side?: Painter;
  over?: boolean;
  lip?: boolean;
  dress?: Painter;
}

const MATERIAL_ART: Record<Material, MaterialArt> = {
  prato: { top: (c, r) => topGrass(c, r), band: bandGrass, body: 'terra', over: true, dress: (c, r) => blades(c, r, 46, 2, 5, GREENS) },
  fiorito: { top: (c, r) => topGrass(c, r), band: bandGrass, body: 'terra', over: true, dress: (c, r) => (blades(c, r, 34, 2, 5, GREENS), flowers(c, r, 10)) },
  erbaalta: { top: (c, r) => topGrass(c, r, true), band: bandGrass, body: 'terra', over: true, dress: (c, r) => blades(c, r, 110, 4, 10, ['#3f7a28', '#4d8a2c', '#62a03a', '#79b046', '#9cbc58', '#b8c46a']) },
  sentiero: { top: topPath, band: bandPath, body: 'terra', dress: (c, r) => blades(c, r, 26, 2, 4.5, GREENS, true) },
  ciottoli: { top: topCobble, band: bandCobble, body: 'terra', lip: true },
  ghiaia: { top: topGravel, band: bandGravel, body: 'terra', lip: true },
  sabbia: { top: topSand, band: null, body: 'arenaria', lip: true },
  roccia: { top: (c, r) => topRock(c, r), band: null, body: 'roccia', lip: true, side: (c, r) => sideRock(c, r) },
  muschio: { top: topMoss, band: bandMoss, body: 'roccia', lip: true, side: (c, r) => sideRock(c, r, [124, 128, 120]) },
  lastre: { top: topFlag, band: bandFlag, body: 'terra', lip: true, dress: (c, r) => blades(c, r, 10, 1.5, 3.5, GREENS, true) },
  assi: { top: topPlanks, band: bandPlanks, body: 'terra', lip: true },
  ghiaccio: { top: topIce, band: bandIce, body: 'roccia', lip: true, side: (c, r) => sideRock(c, r, [128, 142, 150]) },
  fango: { top: topMudGround, band: bandMud, body: 'terra' },
};

/** Grassy materials: get grass decorations and brambles rather than thistles. */
export const isGrassy = (m: Material): boolean => m === 'prato' || m === 'fiorito' || m === 'erbaalta' || m === 'sentiero' || m === 'lastre';

/** What a column is made of `below` blocks under its surface (1 = right under it). */
export function bodyFor(m: Material, below: number): BodyKind {
  const body = MATERIAL_ART[m].body;
  if (below <= 1 || body === 'arenaria') return body;
  return 'roccia';
}

/** A block: a surface material (capped column top) or a body block deeper in the column. */
export type BlockKind = Material | `body:${BodyKind}`;
export interface Wet {
  L?: boolean;
  R?: boolean;
}

/** Draws one block, top corner of the top face at (32, 0). */
export function drawBlock(c: Ctx, kind: BlockKind, variant = 0, wet: Wet = {}): void {
  const seed = hashStr(kind) + variant * 7919;
  let side: Painter, band: Painter | null = null, top: Painter, dress: Painter | undefined, over = false, lipA = 0;
  if (kind.startsWith('body:')) {
    const b = BODIES[kind.slice(5) as BodyKind];
    side = b.side;
    top = b.top;
    lipA = 0.12;
  } else {
    const m = MATERIAL_ART[kind as Material];
    side = m.side ?? BODIES[m.body].side;
    band = m.band;
    top = m.top;
    dress = m.dress;
    over = !!m.over;
    lipA = m.lip ? 0.24 : 0;
  }
  for (const f of ['L', 'R'] as const) {
    inFace(c, f, () => {
      side(c, rnd(seed + (f === 'L' ? 11 : 23)));
      band?.(c, rnd(seed + (f === 'L' ? 31 : 47)));
      if (wet[f]) wetBand(c, rnd(seed + (f === 'L' ? 5 : 6)));
    });
    shadeFace(c, f);
  }
  inTop(c, () => top(c, rnd(seed + 3)));
  topLight(c);
  if (lipA) lip(c, lipA);
  if (over) overhang(c, rnd(seed + 7));
  dress?.(c, rnd(seed + 9));
}

// ---------------------------------------------------------------- water
export const WATER_FRAMES = 16;
export type Edge = 'br' | 'fr' | 'fl' | 'bl';
const EDGE_MAP: Record<Edge, (a: number, d: number) => Pt> = {
  br: (a, d) => [a, d],
  fl: (a, d) => [a, 64 - d],
  bl: (a, d) => [d, a],
  fr: (a, d) => [64 - d, a],
};

/** Water surface on one tile diamond (64 × 32). Tiles seamlessly and loops over WATER_FRAMES. */
export function drawWater(c: Ctx, frame: number, shallow: boolean): void {
  const ph = (frame / WATER_FRAMES) * TAU;
  inTop(c, () => {
    const g = c.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, shallow ? '#4fb2b0' : '#2b7f97');
    g.addColorStop(1, shallow ? '#3a97a2' : '#22657e');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    if (shallow) {
      const r = rnd(77);
      for (let i = 0; i < 10; i++) ell(c, r() * 64, r() * 64, 5 + r() * 8, 3 + r() * 5, 'rgba(240,226,170,.10)');
    }
    c.lineWidth = 1.1;
    for (let j = -1; j <= 8; j++) {
      c.strokeStyle = 'rgba(10,45,65,.22)';
      wavyLine(c, (u) => j * 8 + 3.5 + 1.8 * Math.sin((TAU * u) / 32 + ph + j * 1.7));
      c.strokeStyle = 'rgba(225,250,255,.20)';
      wavyLine(c, (u) => j * 8 + 1.8 * Math.sin((TAU * u) / 32 + ph + j * 1.7));
    }
    for (const [u, v, o] of [[14, 22, 0], [44, 10, 2.1], [36, 50, 4.2], [56, 38, 1.1]] as const) {
      const a = Math.pow(Math.max(0, Math.sin(ph * 2 + o)), 6);
      if (a > 0.02) {
        c.fillStyle = `rgba(255,255,255,${0.85 * a})`;
        c.fillRect(u - 2, v - 0.6, 4, 1.2);
        c.fillRect(u - 0.6, v - 2, 1.2, 4);
      }
    }
  });
}

/** Deep water as a 64 × 32 rectangle that repeats (for a TileSprite): diamond centred, quarters in the corners. */
export function drawWaterRect(c: Ctx, frame: number): void {
  for (const [dx, dy] of [[0, 0], [-32, -16], [32, -16], [-32, 16], [32, 16]] as const) {
    c.save();
    c.translate(dx, dy);
    drawWater(c, frame, false);
    c.restore();
  }
}

/** Foam along one edge of a water tile, where it meets land (64 × 32, transparent elsewhere). */
export function drawFoam(c: Ctx, frame: number, e: Edge): void {
  const ph = (frame / WATER_FRAMES) * TAU;
  const M = EDGE_MAP[e];
  inTop(c, () => {
    c.beginPath();
    c.moveTo(...M(0, 0));
    for (let a = 0; a <= 64; a += 2) c.lineTo(...M(a, 3.4 + 1.5 * Math.sin(a * 0.42 + ph * 2)));
    c.lineTo(...M(64, 0));
    c.closePath();
    c.fillStyle = 'rgba(245,255,255,.62)';
    c.fill();
    c.strokeStyle = `rgba(240,255,255,${0.22 + 0.18 * Math.sin(ph)})`;
    c.lineWidth = 1.2;
    c.beginPath();
    for (let a = 0; a <= 64; a += 2) {
      const p = M(a, 8 + 1.6 * Math.sin(a * 0.3 - ph * 2) + 1.2 * Math.sin(ph));
      if (a) c.lineTo(...p);
      else c.moveTo(...p);
    }
    c.stroke();
  });
}

// ---------------------------------------------------------------- hazards (64 × (32 + HAZARD_PAD), tile top corner at (32, HAZARD_PAD))
export const HAZARD_PAD = 26;
function onTile(c: Ctx, fn: () => void): void {
  c.save();
  c.translate(0, HAZARD_PAD);
  fn();
  c.restore();
}
function tileShadow(c: Ctx, a: number, k: number): void {
  const hw = 32 * k, hh = 16 * k;
  poly(c, [[32, 16 - hh], [32 + hw, 16], [32, 16 + hh], [32 - hw, 16]], `rgba(20,25,10,${a})`);
}

export function drawBrambles(c: Ctx, seed = 5): void {
  const r = rnd(seed);
  onTile(c, () => {
    tileShadow(c, 0.32, 0.9);
    const stems: { x0: number; y0: number; x1: number; y1: number; h: number; col: string }[] = [];
    for (let i = 0; i < 11; i++) {
      const [x0, y0] = T(6 + r() * 52, 6 + r() * 52);
      const dir = r() < 0.5 ? -1 : 1;
      stems.push({ x0, y0, x1: x0 + dir * (10 + r() * 14), y1: y0 + (r() - 0.3) * 8, h: 8 + r() * 12, col: pick(r, ['#5c2c2a', '#6a3a2a', '#4f5a2a', '#5a2a34']) });
    }
    stems.sort((a, b) => a.y0 - b.y0);
    for (const s of stems) {
      const cx = (s.x0 + s.x1) / 2, cy = Math.min(s.y0, s.y1) - s.h;
      for (const [col, w] of [['rgba(0,0,0,.35)', 2.2], [s.col, 1.5]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(s.x0, s.y0);
        c.quadraticCurveTo(cx, cy, s.x1, s.y1);
        c.stroke();
      }
      for (let t = 0.1; t < 1; t += 0.1) {
        const x = (1 - t) * (1 - t) * s.x0 + 2 * (1 - t) * t * cx + t * t * s.x1;
        const y = (1 - t) * (1 - t) * s.y0 + 2 * (1 - t) * t * cy + t * t * s.y1;
        const up = Math.round(t * 10) % 2 ? 1 : -1;
        poly(c, [[x - 0.7, y], [x + 0.7, y], [x + up * 0.6, y - 2.2 * up]], '#e8d8b0');
        if (r() < 0.3) {
          const a = r() * TAU;
          ell(c, x + Math.cos(a) * 2.5, y + Math.sin(a) * 1.5, 2.4, 1.3, pick(r, ['#3f6a26', '#4c7a2c', '#355a20']), a);
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const [x, y0] = T(10 + r() * 44, 10 + r() * 44);
      const y = y0 - 4 - r() * 8;
      const ripe = r() < 0.7;
      for (let k = 0; k < 5; k++) {
        const bx = x + ((k % 3) - 1) * 1.3, by = y + (k > 2 ? 1.2 : 0);
        ell(c, bx, by, 1, 1, ripe ? '#2a1830' : '#c0303a');
        ell(c, bx - 0.3, by - 0.3, 0.35, 0.35, 'rgba(255,255,255,.6)');
      }
    }
  });
}

export function drawThistles(c: Ctx, seed = 9): void {
  const r = rnd(seed);
  onTile(c, () => {
    tileShadow(c, 0.25, 0.7);
    const plants: Pt[] = [];
    for (let i = 0; i < 5; i++) plants.push(T(12 + r() * 40, 12 + r() * 40));
    plants.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of plants) {
      const h = 12 + r() * 8;
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k - 2.5) * 0.5, l = 6 + r() * 3;
        const tx = x + Math.cos(a) * l * 1.2, ty = y + Math.sin(a) * l * 0.5 - 1;
        c.fillStyle = pick(r, ['#7f9a74', '#6c8a62', '#8eaa80']);
        c.beginPath();
        c.moveTo(x, y);
        for (let s = 1; s <= 4; s++) {
          const t = s / 4;
          c.lineTo(x + (tx - x) * t + (s % 2 ? 1.5 : -1.5), y + (ty - y) * t - 1.2);
        }
        c.lineTo(tx, ty);
        c.lineTo(x + 1, y);
        c.fill();
      }
      const hx = x + (r() - 0.5) * 2, hy = y - h;
      c.strokeStyle = '#5f7a56';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(hx, hy);
      c.stroke();
      ell(c, hx, hy + 1.5, 2.8, 2.4, '#6f8a5c');
      c.lineWidth = 0.7;
      for (let k = 0; k < 13; k++) {
        const a = Math.PI + (k / 12) * Math.PI;
        c.strokeStyle = pick(r, ['#a050c0', '#b868d8', '#8a3aa8']);
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(hx + Math.cos(a) * 3.2, hy + Math.sin(a) * 3.6);
        c.stroke();
      }
    }
  });
}

export function drawMud(c: Ctx, seed = 3): void {
  const r = rnd(seed);
  onTile(c, () => {
    inTop(c, () => {
      ell(c, 32, 32, 30, 28, '#5e4630');
      ell(c, 33, 33, 25, 23, '#4a3a26');
      const g = c.createLinearGradient(10, 10, 54, 54);
      g.addColorStop(0, '#6a6438');
      g.addColorStop(1, '#4e4a2a');
      ell(c, 33, 33, 21, 19, g);
      for (let i = 0; i < 6; i++) ell(c, 14 + r() * 36, 14 + r() * 36, 3 + r() * 4, 1.2, 'rgba(220,230,180,.18)', r() * 3);
      c.strokeStyle = 'rgba(220,220,170,.55)';
      c.lineWidth = 0.7;
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        c.arc(18 + r() * 28, 18 + r() * 28, 0.8 + r() * 1.6, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 30; i++) ell(c, r() * 64, r() * 64, 0.8 + r(), 0.8, 'rgba(40,28,15,.4)');
    });
    blades(c, r, 7, 10, 16, ['#5f7a3a', '#6e8a42', '#7a9448']);
    for (let i = 0; i < 2; i++) {
      const [x, y] = T(8 + r() * 10, 8 + r() * 10);
      ell(c, x, y - 14, 1, 3, '#6a4428');
    }
  });
}

// ---------------------------------------------------------------- enemies (pen, 48 × 34 design units, feet at y 32)
export const ENEMY_W = 48;
export const ENEMY_H = 34;
export const ENEMY_FEET_Y = 32;
export const ENEMY_FRAMES: Record<EnemyType, number> = { granchio: 4, riccio: 4, rana: 3 };

function drawCrab(p: Pen, f: number, outline: boolean): void {
  const C = { shell: 0xd8552e, dark: 0x9a3418, light: 0xf59a68, leg: 0xc4482a }, cx = 24, cy = 23;
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const lift = ((i + f + (s > 0 ? 1 : 0)) % 2) * 2;
      const hx = cx + s * (6 + i * 2.2), hy = cy + 1 + i * 0.6, kx = hx + s * (5 + i), ky = cy - 3 - lift + i * 1.2, fx = hx + s * (8 + i * 1.2), fy = 32 - lift * 0.6;
      p.line(hx, hy, kx, ky, 2.1, C.leg);
      p.line(kx, ky, fx, fy, 1.6, C.leg);
    }
  const open = (f % 2) * 0.45 + 0.15;
  for (const s of [-1, 1]) {
    p.line(cx + s * 8, cy - 2, cx + s * 13, cy - 7, 2.6, C.leg);
    p.ellipse(cx + s * 15.5, cy - 9, 7.5, 5.8, C.shell);
    p.tri(cx + s * 13.2, cy - 11, cx + s * 19.8, cy - 13.5 - open * 6, cx + s * 18.6, cy - 9.6, C.shell);
  }
  p.ellipse(cx, cy, 24, 13, C.shell);
  for (const s of [-1, 1]) {
    p.line(cx + s * 3, cy - 5, cx + s * 4.2, cy - 11, 1.3, C.dark);
    p.circle(cx + s * 4.2, cy - 11.6, 2, 0xffffff);
  }
  if (outline) return;
  p.ellipse(cx, cy + 3.4, 21, 5, C.dark, 0.55);
  p.ellipse(cx - 1, cy - 2.6, 15, 5.4, C.light, 0.7);
  p.ellipse(cx - 3, cy - 3.6, 5, 1.6, 0xffffff, 0.5);
  for (const [x, y] of [[-6, 0], [5, -1], [1, 2], [8, 2]] as const) p.circle(cx + x, cy + y, 0.9, C.dark, 0.8);
  for (const s of [-1, 1]) {
    p.circle(cx + s * 4.5, cy - 11.4, 1, OUTLINE);
    p.circle(cx + s * 4, cy - 12.1, 0.4, 0xffffff);
    p.ellipse(cx + s * 15, cy - 10.5, 4, 1.4, C.light, 0.7);
    p.line(cx + s * 17.8, cy - 8.8, cx + s * 19.6, cy - 9.6, 0.5, C.dark, 0.8);
  }
  p.line(cx - 2.4, cy + 3.6, cx + 2.4, cy + 3.6, 0.6, OUTLINE, 0.7);
}

/** Hedgehog, facing right (mirrored when walking left). */
function drawHog(p: Pen, f: number, outline: boolean): void {
  const cx = 20, cy = 23, bob = f % 2 ? -0.6 : 0;
  const st = [0, 1, 2, 3].map((i) => Math.sin((f / 4) * TAU + (i % 2) * Math.PI) * 1.6);
  const FT = 0x4e3220;
  p.ellipse(cx - 7 + st[1]!, 31.6, 4, 2.4, FT);
  p.ellipse(cx + 6 + st[3]!, 31.6, 4, 2.4, FT);
  p.ellipse(cx, cy + bob + 1, 26, 15, 0x6b4a33);
  if (!outline) p.ellipse(cx + 2, cy + 5.5 + bob, 20, 5, 0xb89a78);
  const spines: [number, number, number, number, number, number, number][] = [];
  for (let row = 0; row < 2; row++)
    for (let k = 0; k < 15; k++) {
      const a = Math.PI * (1.1 - (k / 14) * 0.9) + row * 0.05;
      const rx = 11 - row * 2, ry = 7 - row * 1.5;
      const bx = cx - 1 + Math.cos(a) * rx, by = cy - 1 + bob - Math.sin(a) * ry;
      const tx = cx - 1 + Math.cos(a) * (rx + 6.5), ty = cy - 1 + bob - Math.sin(a) * (ry + 6);
      const nx = -Math.sin(a) * 1.8, ny = -Math.cos(a) * 1.8;
      spines.push([bx - nx, by - ny, tx, ty, bx + nx, by + ny, row ? 0x7a5a3e : 0x4a3222]);
    }
  for (const s of spines) p.tri(s[0], s[1], s[2], s[3], s[4], s[5], s[6]);
  if (!outline) for (const s of spines) p.line(s[2] + (s[0] - s[2]) * 0.25, s[3] + (s[1] - s[3]) * 0.25, s[2], s[3], 0.6, 0xeadcc0, 0.9);
  p.ellipse(cx + 9.5, cy + 2.5 + bob, 11, 10, 0xc9a27a);
  p.tri(cx + 11, cy - 1.5 + bob, cx + 11, cy + 6.5 + bob, cx + 21, cy + 4 + bob, 0xd8b48c);
  p.circle(cx + 8.5, cy - 2.5 + bob, 1.9, 0xb08a62);
  if (!outline) {
    p.circle(cx + 21, cy + 4 + bob, 1.6, 0x1d1a18);
    p.circle(cx + 20.6, cy + 3.5 + bob, 0.45, 0xffffff);
    p.circle(cx + 13, cy + 1.4 + bob, 1.3, OUTLINE);
    p.circle(cx + 12.6, cy + 1 + bob, 0.4, 0xffffff);
    p.ellipse(cx + 9, cy + 5 + bob, 3, 1.6, 0xe08a8a, 0.5);
  }
  p.ellipse(cx - 4 + st[0]!, 32, 4.4, 2.6, FT);
  p.ellipse(cx + 8 + st[2]!, 32, 4.4, 2.6, FT);
}

/** Frog facing the camera. Frames: 0 sitting, 1 throat puffed, 2 mid-hop. */
function drawFrog(p: Pen, f: number, outline: boolean): void {
  const jump = f === 2, cx = 24, by = jump ? 19 : 25, G = 0x5aa83c, D = 0x3a7a2a, L = 0xb7d96a;
  for (const s of [-1, 1]) {
    if (jump) {
      p.line(cx + s * 6, by + 4, cx + s * 10, by + 9, 3, G);
      p.line(cx + s * 10, by + 9, cx + s * 8, 31, 2.4, G);
      p.ellipse(cx + s * 8.5, 31.6, 6, 2.2, G);
      p.line(cx + s * 4, by + 2, cx + s * 7, by + 7, 2.2, G);
    } else {
      p.ellipse(cx + s * 9, by + 3, 10, 8, G);
      p.ellipse(cx + s * 11.5, 31.5, 7, 2.6, G);
      p.line(cx + s * 4, by + 2, cx + s * 5, 30.5, 2.4, G);
      p.ellipse(cx + s * 5.6, 31.5, 4.5, 2, G);
    }
  }
  p.ellipse(cx, by, 20, 14, G);
  for (const s of [-1, 1]) p.circle(cx + s * 5, by - 6, 3.8, G);
  if (outline) return;
  p.ellipse(cx, by + 3, f === 1 ? 12 : 11, f === 1 ? 8.4 : 7, f === 1 ? 0xf8f0c4 : 0xf0e6a0);
  p.ellipse(cx - 2, by - 3, 9, 3, L, 0.6);
  for (const [x, y] of [[-6, -1], [6, 0], [-2, -4], [3, -2]] as const) p.circle(cx + x, by + y, 1.2, D, 0.8);
  for (const s of [-1, 1]) {
    p.circle(cx + s * 5, by - 6.3, 2.6, 0xe8c040);
    p.ellipse(cx + s * 5, by - 6.3, 3, 1.1, OUTLINE);
    p.circle(cx + s * 4.3, by - 7.1, 0.6, 0xffffff);
    if (!jump) p.ellipse(cx + s * 9.5, by + 2, 4, 2, L, 0.45);
  }
  p.line(cx - 5.5, by - 1.4, cx + 5.5, by - 1.4, 0.6, OUTLINE, 0.8);
}

/** Hedgehog curled into a spiky ball (immune to scratches). */
function drawHogBall(p: Pen, outline: boolean): void {
  const cx = 24, cy = 22;
  p.ellipse(cx, cy + 2, 22, 18, 0x6b4a33);
  const spines: [number, number, number, number, number, number, number][] = [];
  for (let row = 0; row < 2; row++)
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * TAU + row * 0.14;
      const rx = 9.5 - row * 2.5, ry = 8 - row * 2;
      const bx = cx + Math.cos(a) * rx, by = cy + 2 - Math.sin(a) * ry;
      const tx = cx + Math.cos(a) * (rx + 6), ty = cy + 2 - Math.sin(a) * (ry + 5.5);
      if (ty > 31.5) continue;
      const nx = -Math.sin(a) * 1.7, ny = -Math.cos(a) * 1.7;
      spines.push([bx - nx, by - ny, tx, ty, bx + nx, by + ny, row ? 0x7a5a3e : 0x4a3222]);
    }
  for (const s of spines) p.tri(s[0], s[1], s[2], s[3], s[4], s[5], s[6]);
  if (outline) return;
  for (const s of spines) p.line(s[2] + (s[0] - s[2]) * 0.25, s[3] + (s[1] - s[3]) * 0.25, s[2], s[3], 0.6, 0xeadcc0, 0.9);
  p.circle(cx + 7, cy + 6, 1.4, 0x1d1a18);
}

/** Frame index of the curled hedgehog (after its walk frames). */
export const HOG_BALL_FRAME = ENEMY_FRAMES.riccio;

export function drawEnemy(p: Pen, type: EnemyType, frame: number): void {
  if (type === 'riccio' && frame === HOG_BALL_FRAME) return drawHogBall(p, p.outline);
  const fn = type === 'granchio' ? drawCrab : type === 'riccio' ? drawHog : drawFrog;
  fn(p, frame, p.outline);
}

// ---------------------------------------------------------------- props
/** Fish pickup, 26 × 16, centred. */
export function drawFish(c: Ctx): void {
  c.lineJoin = 'round';
  c.strokeStyle = '#173a55';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(8, 3.6);
  c.quadraticCurveTo(11.5, 0.2, 15.5, 3.8);
  c.closePath();
  c.fillStyle = '#2f7fb8';
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(18.5, 8);
  c.quadraticCurveTo(22.5, 4, 26, 1.8);
  c.lineTo(24.4, 8);
  c.lineTo(26, 14.2);
  c.quadraticCurveTo(22.5, 12, 18.5, 8);
  c.closePath();
  c.fillStyle = '#3d8fc4';
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(11, 8, 9.6, 5.3, 0, 0, TAU);
  const g = c.createLinearGradient(0, 2.7, 0, 13.3);
  g.addColorStop(0, '#2f78b0');
  g.addColorStop(0.45, '#8fd0f0');
  g.addColorStop(1, '#eef8ff');
  c.fillStyle = g;
  c.fill();
  c.stroke();
  c.save();
  c.beginPath();
  c.ellipse(11, 8, 9.6, 5.3, 0, 0, TAU);
  c.clip();
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.lineWidth = 0.5;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.arc(10 + i * 2.4 + (j % 2) * 1.2, 5 + j * 2.2, 1.2, -0.4, Math.PI + 0.4, true);
      c.stroke();
    }
  c.restore();
  c.strokeStyle = 'rgba(23,58,85,.7)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.arc(5.5, 8, 3.4, -0.9, 0.9);
  c.stroke();
  ell(c, 10, 5.2, 5, 1.1, 'rgba(255,255,255,.6)');
  ell(c, 4.6, 7, 1.8, 1.8, '#fff');
  ell(c, 4.4, 7, 1, 1, '#14202a');
  ell(c, 4.1, 6.5, 0.35, 0.35, '#fff');
}

/** Food bowl on a flat stone (checkpoint), 34 × 23, bottom centre at (17, 23). */
export function drawBowl(c: Ctx, active: boolean): void {
  ell(c, 17, 18.6, 16, 4.8, '#5d594f');
  ell(c, 17, 17, 16, 4.6, '#8e8a80');
  ell(c, 15, 16.2, 10, 2.4, 'rgba(255,255,255,.18)');
  const body = active ? '#3f9a5c' : '#7c8c9c', dark = active ? '#2a6e40' : '#56636f';
  c.beginPath();
  c.moveTo(6.5, 9);
  c.quadraticCurveTo(7.5, 15.6, 17, 15.8);
  c.quadraticCurveTo(26.5, 15.6, 27.5, 9);
  c.closePath();
  const g = c.createLinearGradient(6, 0, 28, 0);
  g.addColorStop(0, dark);
  g.addColorStop(0.35, body);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.fill();
  ell(c, 17, 9, 10.5, 3.4, active ? '#5fb878' : '#9aa8b4');
  ell(c, 17, 9.4, 8.8, 2.5, active ? '#7a4a22' : '#2c333a');
  if (active) {
    const r = rnd(4);
    for (let i = 0; i < 18; i++) ell(c, 10.5 + r() * 13, 8.2 + r() * 2.4, 0.9, 0.7, pick(r, ['#b07a3c', '#8a5a2c', '#c89050']));
  }
  c.strokeStyle = 'rgba(255,255,255,.5)';
  c.lineWidth = 0.6;
  c.beginPath();
  c.ellipse(17, 9, 10.5, 3.4, 0, Math.PI * 1.1, Math.PI * 1.6);
  c.stroke();
  const pw = active ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.4)';
  ell(c, 17, 13, 1.4, 1.1, pw);
  for (const dx of [-1.8, -0.6, 0.6, 1.8]) ell(c, 17 + dx, 11.4 - (Math.abs(dx) < 1 ? 0.5 : 0), 0.5, 0.5, pw);
}

/** Wooden kennel (exit), 64 × 64, bottom centre at (32, 64). */
export function drawKennel(c: Ctx, open: boolean): void {
  const r = rnd(12);
  for (let i = 0; i < 8; i++) ell(c, 6 + i * 7, 61.5, 4, 2, pick(r, ['#8e8a80', '#7a766c', '#a29c8e']));
  const side: Pt[] = [[48, 29], [58, 23], [58, 55], [48, 61]];
  poly(c, side, '#6e4628');
  c.save();
  poly(c, side);
  c.clip();
  c.strokeStyle = 'rgba(30,15,5,.45)';
  c.lineWidth = 0.7;
  for (let x = 51; x < 58; x += 3.4) {
    c.beginPath();
    c.moveTo(x, 10);
    c.lineTo(x, 64);
    c.stroke();
  }
  c.restore();
  const planks = [0xa8743f, 0x9a6838, 0xb27c46, 0xa06c3a, 0xad7742, 0x966434];
  planks.forEach((col, i) => {
    const x = 6 + i * 7;
    const g = c.createLinearGradient(x, 0, x + 7, 0);
    g.addColorStop(0, css(col));
    g.addColorStop(1, css(col, 0.88));
    c.fillStyle = g;
    c.fillRect(x, 28, 7, 33);
    c.fillStyle = 'rgba(40,20,8,.55)';
    c.fillRect(x + 6.4, 28, 0.6, 33);
    c.strokeStyle = 'rgba(70,40,18,.3)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(x + 2 + r() * 3, 30);
    c.quadraticCurveTo(x + 2, 44, x + 3 + r() * 2, 60);
    c.stroke();
  });
  c.fillStyle = 'rgba(20,10,4,.35)';
  c.fillRect(6, 28, 42, 3);
  const gable: Pt[] = [[3, 30], [27, 6], [51, 30]];
  poly(c, gable, '#8a5a32');
  c.save();
  poly(c, gable);
  c.clip();
  c.strokeStyle = 'rgba(40,20,8,.45)';
  c.lineWidth = 0.6;
  for (let y = 10; y < 30; y += 4) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(60, y);
    c.stroke();
  }
  c.restore();
  const roof: Pt[] = [[27, 5], [37, 0], [62, 24], [52, 30]];
  poly(c, roof, '#6a3324');
  c.save();
  poly(c, roof);
  c.clip();
  for (let k = 0; k < 9; k++) {
    const t = k / 8, x0 = 27 + 25 * t, y0 = 5 + 25 * t;
    for (let s = 0; s < 4; s++) {
      const sx = x0 + s * 2.6, sy = y0 - s * 1.5;
      c.fillStyle = pick(r, ['#8c4632', '#7a3b2a', '#9a5038', '#6e3324']);
      rrect(c, sx - 1, sy - 0.5, 3.6, 3.4, 1);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.fillRect(sx - 1, sy + 2.4, 3.6, 0.6);
    }
  }
  for (let i = 0; i < 26; i++) ell(c, 32 + r() * 26, 6 + r() * 22, 0.8 + r() * 1.8, 0.7 + r() * 1.2, pick(r, ['#5d8f34', '#6fa23e', '#4b7a2a']));
  c.restore();
  c.strokeStyle = '#4e2a1a';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(2, 31);
  c.lineTo(27, 5.5);
  c.lineTo(52, 31);
  c.stroke();
  c.lineCap = 'butt';
  c.strokeStyle = 'rgba(255,220,180,.35)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(3, 29.5);
  c.lineTo(27, 4.5);
  c.stroke();
  rrect(c, 20, 15, 14, 7, 1.5);
  c.fillStyle = '#c89a62';
  c.fill();
  c.strokeStyle = '#5a3a20';
  c.lineWidth = 0.6;
  c.stroke();
  c.save();
  c.translate(27, 18.5);
  c.scale(0.42, 0.42);
  c.translate(-13, -8);
  drawFish(c);
  c.restore();
  const door = () => {
    c.beginPath();
    c.moveTo(17, 61);
    c.lineTo(17, 42);
    c.arc(27, 42, 10, Math.PI, 0);
    c.lineTo(37, 61);
    c.closePath();
  };
  door();
  if (open) {
    const g = c.createRadialGradient(27, 58, 2, 27, 52, 18);
    g.addColorStop(0, '#5a3a1c');
    g.addColorStop(1, '#140c08');
    c.fillStyle = g;
    c.fill();
    ell(c, 27, 58.5, 8, 2.6, '#c0453a');
    ell(c, 26, 57.6, 5, 1.2, '#e06a5a');
    const glow = (x: number, y: number, rad: number, col: string) => {
      const gl = c.createRadialGradient(x, y, 0, x, y, rad);
      gl.addColorStop(0, col);
      gl.addColorStop(1, 'rgba(255,210,100,0)');
      c.fillStyle = gl;
      c.beginPath();
      c.arc(x, y, rad, 0, TAU);
      c.fill();
    };
    glow(27, 50, 16, 'rgba(255,200,90,.45)');
    glow(46, 34, 9, 'rgba(255,226,122,.9)');
    c.strokeStyle = '#3a2a1a';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(46, 30);
    c.lineTo(46, 32);
    c.stroke();
    rrect(c, 44, 32, 4, 5, 1);
    c.fillStyle = '#ffe27a';
    c.fill();
    c.stroke();
  } else {
    c.fillStyle = '#7a5232';
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(30,15,5,.6)';
    c.lineWidth = 0.7;
    for (const x of [21.5, 26, 30.5, 35]) {
      c.beginPath();
      c.moveTo(x, 30);
      c.lineTo(x, 62);
      c.stroke();
    }
    c.fillStyle = '#4a4a50';
    c.fillRect(16, 45, 22, 2);
    c.fillRect(16, 55, 22, 2);
    c.restore();
    c.strokeStyle = '#e8b830';
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(27, 48.5, 2.4, Math.PI, 0);
    c.stroke();
    rrect(c, 24, 48.5, 6, 5, 1);
    c.fillStyle = '#f0c040';
    c.fill();
    ell(c, 27, 50.6, 0.7, 0.9, '#5a4010');
  }
  door();
  c.strokeStyle = 'rgba(30,15,5,.8)';
  c.lineWidth = 1;
  c.stroke();
}

const crateSide: Painter = (c, r) => {
  c.fillStyle = '#9a7048';
  c.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 4; i++) {
    const y = i * 8;
    c.fillStyle = pick(r, ['#a87a4e', '#9a6c44', '#b0845a']);
    c.fillRect(0, y, 64, 8);
    c.fillStyle = 'rgba(40,20,8,.5)';
    c.fillRect(0, y + 7.3, 64, 0.7);
    c.strokeStyle = 'rgba(70,40,18,.3)';
    c.lineWidth = 0.5;
    wavyLine(c, (x) => y + 3 + Math.sin(x * 0.2 + i) * 0.6 + r(), 8);
  }
  c.fillStyle = '#7a5232';
  c.fillRect(0, 0, 7, 32);
  c.fillRect(57, 0, 7, 32);
  c.fillRect(0, 0, 64, 3);
  c.strokeStyle = '#7a5232';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(7, 30);
  c.lineTo(57, 3);
  c.stroke();
  for (const [x, y] of [[3.5, 2], [60.5, 2], [3.5, 29], [60.5, 29]] as const) ell(c, x, y, 0.9, 0.9, '#c9c2b4');
  for (let i = 0; i < 12; i++) ell(c, r() * 64, 26 + r() * 6, 1.4 + r() * 2, 1 + r(), pick(r, ['rgba(93,143,52,.8)', 'rgba(111,162,62,.7)']));
};
const crateTop: Painter = (c, r) => {
  for (let i = 0; i < 5; i++) {
    c.fillStyle = pick(r, ['#b88a5c', '#a87a4e', '#c09466']);
    c.fillRect(0, i * 12.8, 64, 12.8);
    c.fillStyle = 'rgba(40,20,8,.6)';
    c.fillRect(0, i * 12.8 + 12, 64, 1.2);
  }
  c.fillStyle = '#7a5232';
  c.fillRect(0, 0, 64, 6);
  c.fillRect(0, 58, 64, 6);
  c.fillRect(0, 0, 6, 64);
  c.fillRect(58, 0, 6, 64);
};
/** Weathered wooden crate (breakable), a unit cube like a block: 64 × 64, top corner at (32, 0). */
export function drawCrate(c: Ctx): void {
  for (const f of ['L', 'R'] as const) {
    inFace(c, f, () => crateSide(c, rnd(f === 'L' ? 3 : 4)));
    shadeFace(c, f);
  }
  inTop(c, () => crateTop(c, rnd(5)));
  topLight(c);
  lip(c, 0.25);
}

/** Thickness in px of the bouncy mushroom texture below its cap's centre line. */
export const MUSHROOM_PX = 14;
/**
 * Bouncy mushroom (cushion): a broad, low cap sitting on its cell, TILE_W × (TILE_H + MUSHROOM_PX).
 * The centre of the cap top is at (TILE_W / 2, TILE_H / 2). It stays low so the cat standing on it
 * (at the cell surface) looks like it sinks into the cap.
 */
export function drawMushroom(c: Ctx): void {
  const cx = TILE_W / 2, cy = TILE_H / 2;
  ell(c, cx, cy + 11, 22, 6, 'rgba(20,25,10,.3)');
  const sg = c.createLinearGradient(cx - 8, 0, cx + 8, 0);
  sg.addColorStop(0, '#d8ccb4');
  sg.addColorStop(0.35, '#fbf4e6');
  sg.addColorStop(1, '#c4b698');
  c.fillStyle = sg;
  rrect(c, cx - 7, cy + 2, 14, 10, 4);
  c.fill();
  ell(c, cx, cy + 5, 25, 7, '#e8d8bc');
  c.strokeStyle = 'rgba(150,120,90,.45)';
  c.lineWidth = 0.5;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 6, cy + 5 + Math.sin(a) * 1.6);
    c.lineTo(cx + Math.cos(a) * 23, cy + 5 + Math.sin(a) * 6.2);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(cx, cy + 3, 27, 12, 0, Math.PI, TAU);
  c.ellipse(cx, cy + 3, 27, 4.5, 0, 0, Math.PI);
  c.closePath();
  const cg = c.createRadialGradient(cx - 8, cy - 7, 2, cx, cy, 30);
  cg.addColorStop(0, '#ff6a50');
  cg.addColorStop(0.55, '#d8342a');
  cg.addColorStop(1, '#8e1c18');
  c.fillStyle = cg;
  c.fill();
  c.strokeStyle = 'rgba(80,10,8,.6)';
  c.lineWidth = 0.8;
  c.stroke();
  for (const [x, y, rx, ry] of [[-12, -2, 3.4, 1.8], [0, -6, 3.8, 2], [11, -3, 3.2, 1.7], [-19, 2, 2.2, 1.3], [19, 2, 2.2, 1.2], [-5, 1, 2.4, 1.3], [6, 1, 2.6, 1.4]] as const) {
    ell(c, cx + x + 0.4, cy + y + 0.5, rx, ry, 'rgba(90,10,8,.35)');
    ell(c, cx + x, cy + y, rx, ry, '#fbf4e6');
  }
  c.strokeStyle = 'rgba(255,220,200,.5)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.ellipse(cx, cy + 3, 22, 9, 0, Math.PI * 1.15, Math.PI * 1.45);
  c.stroke();
}

/** Raft of four logs bound with rope (moving platform piece), TILE_W × (TILE_H + slab). */
export function drawRaft(c: Ctx, slab: number): void {
  const r = rnd(21);
  inFace(c, 'L', () => {
    const g = c.createLinearGradient(0, 0, 0, slab);
    g.addColorStop(0, '#8a6038');
    g.addColorStop(1, '#4e3218');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, slab);
    c.strokeStyle = 'rgba(30,15,5,.5)';
    c.lineWidth = 0.5;
    for (let k = 0; k < 3; k++) wavyLine(c, () => 2 + k * 2 + (r() - 0.5), 6);
    c.fillStyle = '#c8b48a';
    c.fillRect(10, 0, 4, slab);
    c.fillRect(50, 0, 4, slab);
  }, slab);
  shadeFace(c, 'L', slab);
  inFace(c, 'R', () => {
    c.fillStyle = '#3a2410';
    c.fillRect(0, 0, 64, slab);
    for (let i = 0; i < 4; i++) {
      const s = 64 - (i * 16 + 8), h = slab / 2;
      ell(c, s, h, 7.6, h - 0.1, '#c8a070');
      c.strokeStyle = 'rgba(120,80,40,.6)';
      c.lineWidth = 0.5;
      for (const k of [0.74, 0.47, 0.24]) {
        c.beginPath();
        c.ellipse(s, h, 7.6 * k, (h - 0.1) * k, 0, 0, TAU);
        c.stroke();
      }
      c.strokeStyle = '#5a3a1c';
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(s, h, 7.6, h - 0.1, 0, 0, TAU);
      c.stroke();
    }
  }, slab);
  shadeFace(c, 'R', slab);
  inTop(c, () => {
    for (let i = 0; i < 4; i++) {
      const v = i * 16;
      const g = c.createLinearGradient(0, v, 0, v + 16);
      g.addColorStop(0, '#5a3a1c');
      g.addColorStop(0.3, '#a87c4c');
      g.addColorStop(0.55, '#8a6038');
      g.addColorStop(1, '#4a2e14');
      c.fillStyle = g;
      c.fillRect(0, v, 64, 16);
      c.strokeStyle = 'rgba(40,20,8,.45)';
      c.lineWidth = 0.7;
      for (let k = 0; k < 5; k++) {
        const y = v + 3 + k * 2.4;
        c.beginPath();
        c.moveTo(r() * 10, y);
        c.lineTo(20 + r() * 44, y + (r() - 0.5));
        c.stroke();
      }
    }
    for (const u of [10, 50]) {
      c.fillStyle = '#c8b48a';
      c.fillRect(u, 0, 4, 64);
      c.strokeStyle = 'rgba(90,70,40,.6)';
      c.lineWidth = 0.5;
      for (let v = 0; v < 64; v += 2.4) {
        c.beginPath();
        c.moveTo(u, v);
        c.lineTo(u + 4, v + 1.2);
        c.stroke();
      }
    }
    for (let i = 0; i < 10; i++) ell(c, r() * 64, r() * 64, 1.4 + r() * 2, 1 + r(), 'rgba(93,143,52,.55)');
  });
  topLight(c);
}

/** Weathered, cracked planks that will give way (crumbling platform), TILE_W × (TILE_H + slab). */
export function drawCrumble(c: Ctx, slab: number): void {
  const r = rnd(33);
  for (const f of ['L', 'R'] as const) {
    inFace(c, f, () => {
      c.fillStyle = f === 'L' ? '#9a7048' : '#6e4c2c';
      c.fillRect(0, 0, 64, slab);
      c.fillStyle = 'rgba(40,20,8,.5)';
      for (let u = 12.8; u < 64; u += 12.8) c.fillRect(u - 0.5, 0, 1, slab);
    }, slab);
    shadeFace(c, f, slab);
  }
  inTop(c, () => {
    topPlanks(c, r);
    // Pale, sun-bleached wood with dark cracks: reads as fragile next to the sturdy raft.
    c.fillStyle = 'rgba(230,210,170,.28)';
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = 'rgba(30,15,5,.85)';
    c.lineWidth = 1.1;
    for (let k = 0; k < 5; k++) {
      let u = 6 + r() * 52, v = r() * 64;
      c.beginPath();
      c.moveTo(u, v);
      for (let s = 0; s < 3; s++) {
        u += (r() - 0.5) * 6;
        v += 4 + r() * 6;
        c.lineTo(u, v);
      }
      c.stroke();
    }
  });
  topLight(c);
  lip(c, 0.2);
}

/** Lever on a stone base, 40 × 44, base centre at (20, 38). Pulled = handle to the right, green knob. */
export function drawLever(c: Ctx, on: boolean): void {
  ell(c, 20, 39, 15, 5, 'rgba(20,25,10,.35)');
  c.fillStyle = '#8e8a80';
  rrect(c, 9, 30, 22, 9, 3);
  c.fill();
  c.fillStyle = '#b4ae9e';
  rrect(c, 9, 29, 22, 5, 2.5);
  c.fill();
  const a = on ? 0.6 : -0.6;
  const tx = 20 + Math.sin(a) * 22, ty = 31 - Math.cos(a) * 22;
  c.lineCap = 'round';
  c.strokeStyle = '#3a2414';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(20, 31);
  c.lineTo(tx, ty);
  c.stroke();
  c.strokeStyle = '#a07040';
  c.lineWidth = 3;
  c.stroke();
  c.lineCap = 'butt';
  const knob = on ? '#5cc44a' : '#e0503a';
  ell(c, tx, ty, 5.4, 5.4, '#2b2118');
  ell(c, tx, ty, 4.4, 4.4, knob);
  ell(c, tx - 1.4, ty - 1.6, 1.6, 1.2, 'rgba(255,255,255,.6)');
  ell(c, 20, 31, 2.4, 2, '#4a4038');
}

/** Height of the palisade (gate) in blocks. */
export const GATE_BLOCKS = 3;
/** Palisade of sharpened logs filling one cell, TILE_W × (TILE_H + GATE_BLOCKS·TILE_Z); top corner of its base box at (32, ~). */
export function drawGate(c: Ctx): void {
  const hz = GATE_BLOCKS * TILE_Z;
  const r = rnd(41);
  // Logs along the two visible faces, back to front: left face towards the front corner, then
  // the right face from its back end towards the front corner.
  const order: [Face, number][] = [];
  for (let i = 0; i < 5; i++) order.push(['L', 6 + i * 13]);
  for (let i = 4; i >= 0; i--) order.push(['R', 6 + i * 13]);
  for (const [f, u] of order) {
    const base: Pt = f === 'L' ? [u * 0.5, 16 + u * 0.25 + hz] : [32 + u * 0.5, 32 - u * 0.25 + hz];
    const top = base[1] - hz + 4 + r() * 4;
    const x = base[0];
    const g = c.createLinearGradient(x - 4, 0, x + 4, 0);
    g.addColorStop(0, f === 'L' ? '#6a4a2a' : '#4a2e14');
    g.addColorStop(0.4, f === 'L' ? '#b8885a' : '#8a5e38');
    g.addColorStop(1, '#3a220e');
    c.fillStyle = g;
    c.fillRect(x - 3.6, top, 7.2, base[1] - top);
    poly(c, [[x - 3.6, top], [x, top - 6], [x + 3.6, top]], '#c49a68');
    c.strokeStyle = 'rgba(30,15,5,.5)';
    c.lineWidth = 0.6;
    c.strokeRect(x - 3.6, top, 7.2, base[1] - top);
    // Rope bands.
    c.fillStyle = '#d8c49a';
    c.fillRect(x - 3.6, top + hz * 0.25, 7.2, 2);
    c.fillRect(x - 3.6, top + hz * 0.65, 7.2, 2);
  }
}

/** Golden bell on a red ribbon (secret collectible), 24 × 28, base of the bell at y 24. */
export function drawBell(c: Ctx): void {
  c.fillStyle = '#d8342a';
  rrect(c, 8, 1, 8, 4, 2);
  c.fill();
  poly(c, [[9, 4], [6, 9], [10, 7]], '#b82820');
  poly(c, [[15, 4], [18, 9], [14, 7]], '#b82820');
  const g = c.createRadialGradient(9, 10, 1, 12, 14, 13);
  g.addColorStop(0, '#fff6c0');
  g.addColorStop(0.35, '#ffd24a');
  g.addColorStop(1, '#b07a10');
  c.beginPath();
  c.moveTo(12, 5);
  c.bezierCurveTo(5, 5, 5, 14, 4, 21);
  c.lineTo(20, 21);
  c.bezierCurveTo(19, 14, 19, 5, 12, 5);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = '#6a4608';
  c.lineWidth = 1;
  c.stroke();
  ell(c, 12, 21.5, 9, 2.4, '#e0a828');
  ell(c, 12, 23.2, 2.4, 2.2, '#5a3a08');
  ell(c, 9, 11, 1.6, 3.4, 'rgba(255,255,255,.65)', -0.3);
}

/** A small leaf blown by the wind, 10 × 6. */
export function drawLeaf(c: Ctx): void {
  ell(c, 5, 3, 4.6, 2.4, '#8cbf4a', 0.3);
  c.strokeStyle = '#4d7a2a';
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(1, 4);
  c.lineTo(9, 2);
  c.stroke();
}

// ---------------------------------------------------------------- decorations (64 × 48, anchored at DECO_ANCHOR)
export const DECO_W = 64;
export const DECO_H = 48;
export const DECO_ANCHOR: Pt = [32, 40];
export type DecoKind = 'ciuffo' | 'fiori' | 'felce' | 'canne' | 'sassi' | 'ninfee';

function decoTuft(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  ell(c, x, y, 7, 2.6, 'rgba(20,25,10,.25)');
  c.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.8, l = 5 + r() * 7;
    c.strokeStyle = pick(r, ['#3f7a28', '#4d8a2c', '#62a03a', '#79b046', '#9cbc58']);
    c.lineWidth = 0.9 + r() * 0.5;
    c.beginPath();
    c.moveTo(x + (r() - 0.5) * 5, y);
    c.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.7, x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.lineCap = 'butt';
}
function decoFern(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  ell(c, x, y, 10, 3.4, 'rgba(20,25,10,.25)');
  for (let f = 0; f < 7; f++) {
    const a = Math.PI + 0.25 + (f / 6) * (Math.PI - 0.5), l = 11 + r() * 5;
    const ex = x + Math.cos(a) * l * 1.3, ey = y + Math.sin(a) * l * 0.9 - 2, my = Math.min(y, ey) - 5;
    c.strokeStyle = '#3a6a24';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + ex) / 2, my, ex, ey);
    c.stroke();
    for (let t = 0.15; t < 1; t += 0.1) {
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * ((x + ex) / 2) + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
      const s = 2.6 * (1 - t) + 0.6;
      ell(c, px - s * 0.5, py - 0.5, s * 0.6, s * 0.3, pick(r, ['#4f8a2c', '#62a03a', '#5a9a34']), -0.6);
      ell(c, px + s * 0.5, py - 0.5, s * 0.6, s * 0.3, pick(r, ['#4f8a2c', '#62a03a', '#5a9a34']), 0.6);
    }
  }
}
function decoReeds(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = x + (r() - 0.5) * 14, l = 16 + r() * 16, lean = (r() - 0.5) * 5;
    c.strokeStyle = pick(r, ['#6e8a42', '#7a9448', '#5f7a3a', '#8aa456']);
    c.lineWidth = 1 + r() * 0.4;
    c.beginPath();
    c.moveTo(bx, y + (r() - 0.5) * 3);
    c.quadraticCurveTo(bx + lean * 0.3, y - l * 0.6, bx + lean, y - l);
    c.stroke();
    if (i % 3 === 0) {
      c.strokeStyle = '#6a4428';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(bx + lean * 0.8, y - l + 2);
      c.lineTo(bx + lean * 0.9, y - l + 7);
      c.stroke();
    }
  }
  c.lineCap = 'butt';
}
function decoPebbles(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  for (const [dx, dy, s] of [[-6, 1, 4.4], [3, -1, 3.2], [7, 2, 2.4], [-1, 3, 2]] as const) {
    ell(c, x + dx + 0.6, y + dy + 1, s, s * 0.55, 'rgba(20,20,10,.35)');
    ell(c, x + dx, y + dy, s, s * 0.62, pick(r, ['#a49a88', '#8e8676', '#bdb29c', '#9a948a']));
    ell(c, x + dx - s * 0.25, y + dy - s * 0.25, s * 0.5, s * 0.25, 'rgba(255,255,255,.35)');
  }
}
function decoFlowers(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  decoTuft(c, rnd(36));
  for (let i = 0; i < 5; i++) {
    const fx = x + (r() - 0.5) * 12, fy = y - 6 - r() * 8;
    c.strokeStyle = '#3f7a28';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(fx, y);
    c.lineTo(fx, fy);
    c.stroke();
    if (i % 2) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        ell(c, fx + Math.cos(a) * 1.6, fy + Math.sin(a) * 1.2, 1.6, 1.2, '#e8382a');
      }
      ell(c, fx, fy, 0.8, 0.8, '#2a1a1a');
    } else {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        ell(c, fx + Math.cos(a) * 1.7, fy + Math.sin(a) * 1.1, 1, 0.5, '#ffffff', a);
      }
      ell(c, fx, fy, 0.9, 0.8, '#f2b830');
    }
  }
}
function decoLily(c: Ctx): void {
  const [x, y] = DECO_ANCHOR;
  for (const [dx, dy, s, rot] of [[-5, 2, 8, 0.3], [6, -1, 6, -0.5]] as const) {
    c.beginPath();
    c.ellipse(x + dx, y + dy, s, s * 0.5, 0, rot + 0.25, rot + TAU - 0.25);
    c.lineTo(x + dx, y + dy);
    c.closePath();
    c.fillStyle = '#4f8f3a';
    c.fill();
    c.strokeStyle = '#2f5e22';
    c.lineWidth = 0.6;
    c.stroke();
    ell(c, x + dx - s * 0.2, y + dy - s * 0.12, s * 0.5, s * 0.2, 'rgba(200,240,160,.3)');
  }
  const fx = x - 4, fy = y - 1;
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + (k / 6) * Math.PI;
    ell(c, fx + Math.cos(a) * 2.2, fy + Math.sin(a) * 1.8, 1.8, 0.9, k % 2 ? '#f6b8d0' : '#fbd6e4', a);
  }
  ell(c, fx, fy, 1.1, 0.8, '#f2c830');
}

export function drawDeco(c: Ctx, kind: DecoKind, seed: number): void {
  const r = rnd(seed);
  const fn: Record<DecoKind, (c: Ctx, r: Rng) => void> = { ciuffo: decoTuft, fiori: decoFlowers, felce: decoFern, canne: decoReeds, sassi: decoPebbles, ninfee: decoLily };
  fn[kind](c, r);
}

