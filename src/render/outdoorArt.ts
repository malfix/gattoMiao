/**
 * Procedural outdoor art (grass, soil, rock, water, props, enemies), drawn with Canvas 2D.
 * Everything is in game px on the iso grid: a tile top is a 64 × 32 diamond, a block is 32 px tall.
 * Block textures: top corner of the top face at (32, BLOCK_PAD), so tufts of grass can stick out above.
 * Registration as Phaser textures lives in render/outdoorTextures.ts.
 */
import { TILE_H, TILE_Z } from '../config';
import type { Material } from '../level/schema';
import { css, ell, hashStr, pick, poly, rnd, rrect, speck, TAU, type Ctx, type Pt, type Rng } from './canvasKit';
import { inFace, inTop, lip, shadeFace, topLight, wavyLine, T, type Painter, type Rgb } from './isoPaint';

/** Headroom above a block's top face, px (grass blades, flowers). */
export const BLOCK_PAD = 12;
/** Height of a block texture, px. */
export const BLOCK_TEX_H = TILE_H + TILE_Z + BLOCK_PAD;

// ---------------------------------------------------------------- side textures (face space 64 × 32)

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

export const topPlanks: Painter = (c, r) => {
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

/** Autumn leaves fallen on the grass: darker grass under a carpet of orange, red and yellow leaves. */
const LEAF_COLS = ['#d8642a', '#e8963a', '#c8402a', '#f0c040', '#a85a24', '#e07a30'];
function leaf(c: Ctx, x: number, y: number, s: number, rot: number, col: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  ell(c, 0, 0, s, s * 0.55, col);
  c.strokeStyle = 'rgba(80,30,10,.45)';
  c.lineWidth = 0.4;
  c.beginPath();
  c.moveTo(-s, 0);
  c.lineTo(s, 0);
  c.stroke();
  c.restore();
}
const topLeaves: Painter = (c, r) => {
  topGrass(c, r, true);
  c.fillStyle = 'rgba(120,70,20,.25)';
  c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 46; i++) leaf(c, r() * 66 - 1, r() * 66 - 1, 2 + r() * 2.4, r() * 6.3, pick(r, LEAF_COLS));
};
const dressLeaves: Painter = (c, r) => {
  blades(c, r, 14, 2, 4, ['#6a7a2c', '#8a8a34', '#5a6a28']);
  for (let i = 0; i < 6; i++) {
    const u = 4 + r() * 56, v = 4 + r() * 56;
    leaf(c, 0.5 * u - 0.5 * v + 32, 0.25 * u + 0.25 * v - 0.6, 1.8 + r() * 1.4, r() * 6.3, pick(r, LEAF_COLS));
  }
};

// ---------------------------------------------------------------- screen-space dressing
export function blades(c: Ctx, r: Rng, n: number, lmin: number, lmax: number, cols: readonly string[], edge = false): void {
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
  foglie: { top: topLeaves, band: bandGrass, body: 'terra', over: true, dress: (c, r) => dressLeaves(c, r) },
};

/** Grassy materials: get grass decorations and brambles rather than thistles. */
export const isGrassy = (m: Material): boolean => m === 'prato' || m === 'fiorito' || m === 'erbaalta' || m === 'sentiero' || m === 'lastre' || m === 'foglie';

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

