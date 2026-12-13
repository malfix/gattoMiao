/**
 * Static traps drawn on a tile: brambles and thistles (spikes) and the mud puddle (water trap).
 * Registered as atlas frames in render/outdoorTextures.ts.
 */
import { ell, pick, poly, rnd, TAU, type Ctx, type Pt } from './canvasKit';
import { inTop, T } from './isoPaint';
import { blades } from './outdoorArt';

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

