/**
 * Props and traps drawn with Canvas 2D in game px: hazards (brambles, thistles, mud), fish, bowl,
 * kennel, crate, mushroom, rafts and planks, lever, palisade, bell, stone, leaf.
 * Registered as atlas frames in render/outdoorTextures.ts.
 */
import { TILE_H, TILE_W, TILE_Z } from '../config';
import { css, ell, pick, poly, rnd, rrect, TAU, type Ctx, type Pt } from './canvasKit';
import { inFace, inTop, lip, shadeFace, topLight, wavyLine, T, type Face, type Painter } from './isoPaint';
import { blades, topPlanks } from './outdoorArt';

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

/** A stone dropped by the seagull, 12 × 10. */
export function drawStone(c: Ctx): void {
  ell(c, 6, 5.5, 5, 4, '#5e5a54');
  ell(c, 5.5, 5, 4.4, 3.4, '#8e8a80');
  ell(c, 4.2, 3.8, 1.6, 1, 'rgba(255,255,255,.45)');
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


/** Pressure plate: a round, slightly raised stone disc on the tile, TILE_W × TILE_H (tile diamond). */
export function drawPlate(c: Ctx): void {
  const cx = TILE_W / 2, cy = TILE_H / 2;
  ell(c, cx, cy + 2, 21, 10.5, 'rgba(20,20,10,.35)');
  ell(c, cx, cy + 1, 20, 10, '#6e6a60');
  ell(c, cx, cy - 0.5, 19, 9.5, '#a8a294');
  ell(c, cx - 4, cy - 2.5, 9, 3.5, 'rgba(255,255,240,.3)');
  c.strokeStyle = 'rgba(60,55,45,.6)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.ellipse(cx, cy - 0.5, 12, 6, 0, 0, TAU);
  c.stroke();
  // Paw print in the middle: press here.
  ell(c, cx, cy + 0.5, 3.2, 2.2, 'rgba(70,60,50,.6)');
  for (const [dx, dy] of [[-3.5, -2.6], [-1.2, -3.8], [1.2, -3.8], [3.5, -2.6]] as const) ell(c, cx + dx, cy + dy, 1, 0.8, 'rgba(70,60,50,.6)');
}

/** A golden paw print (hidden collectible), 20 × 16. */
export function drawPawPrint(c: Ctx): void {
  const gold = '#ffcf4a', dark = 'rgba(110,70,10,.8)';
  const pad = (x: number, y: number, rx: number, ry: number) => {
    ell(c, x + 0.6, y + 0.8, rx, ry, dark);
    ell(c, x, y, rx, ry, gold);
    ell(c, x - rx * 0.3, y - ry * 0.35, rx * 0.4, ry * 0.3, 'rgba(255,255,230,.8)');
  };
  pad(10, 10.5, 4.6, 3.8);
  pad(4, 5.5, 2, 2.4);
  pad(8, 3, 2, 2.4);
  pad(12, 3, 2, 2.4);
  pad(16, 5.5, 2, 2.4);
}
