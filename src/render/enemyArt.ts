/**
 * Enemy art (crab, hedgehog, frog), drawn with the outlined Pen of canvasKit at 2× and shown at
 * half scale. Registered in render/outdoorTextures.ts.
 */
import type { EnemyType } from '../level/schema';
import { OUTLINE, TAU, type Pen } from './canvasKit';

// Pen design units: 48 × 34, feet at y 32.
export const ENEMY_W = 48;
export const ENEMY_H = 34;
export const ENEMY_FEET_Y = 32;
/** Walk frames per enemy; the rival cat (gatto) is drawn with the cat art instead (0 here). */
export const ENEMY_FRAMES: Record<EnemyType, number> = { granchio: 4, riccio: 4, rana: 3, gatto: 0 };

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


// ---------------------------------------------------------------- seagull boss (pen, 64 × 48, feet at y 44)
export const GULL_W = 64;
export const GULL_H = 48;
export const GULL_FEET_Y = 44;
/** Frames: 0 wings up, 1 wings down, 2 standing dazed, 3 diving (wings swept back). */
export const GULL_FRAMES = 4;

export function drawSeagull(p: Pen, frame: number): void {
  const W = 0xf4f4f0, G = 0x9aa4ae, D = 0x4a525a, Y = 0xf2b632, O = 0xe07a2a;
  const outline = p.outline;
  const cx = 32;
  if (frame === 2) {
    // Standing, dazed: body upright on orange legs, wings folded.
    p.line(cx - 4, 36, cx - 5, 44, 2, O);
    p.line(cx + 4, 36, cx + 5, 44, 2, O);
    p.ellipse(cx - 6, 44, 6, 2, O);
    p.ellipse(cx + 6, 44, 6, 2, O);
    p.ellipse(cx, 29, 20, 18, W);
    p.ellipse(cx - 5, 29, 10, 15, G);
    p.ellipse(cx + 5, 29, 10, 15, G);
    p.tri(cx - 8, 36, cx - 14, 41, cx - 4, 38, D);
    p.circle(cx, 15, 7.5, W);
    p.tri(cx + 4, 15, cx + 15, 17, cx + 4, 19, Y);
    if (outline) return;
    p.circle(cx + 7.5, 17.4, 1, 0xd8342a);
    // Spiral eyes and stars: dazed.
    for (const s of [-1, 1]) {
      p.circle(cx + s * 3, 13.5, 1.8, 0x1d1a18);
      p.circle(cx + s * 3, 13.5, 0.9, 0xffffff);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      p.circle(cx + Math.cos(a) * 9, 5 + Math.sin(a) * 2.5, 1.6, 0xffd24a);
    }
    return;
  }
  const up = frame === 0;
  const dive = frame === 3;
  // Wings.
  for (const s of [-1, 1]) {
    if (dive) {
      p.tri(cx + s * 3, 24, cx + s * 10, 18, cx + s * 2, 34, G);
      continue;
    }
    const tipY = up ? 4 : 34;
    const midY = up ? 14 : 28;
    p.tri(cx + s * 4, 22, cx + s * 18, midY, cx + s * 6, 28, G);
    p.tri(cx + s * 16, midY - 1, cx + s * 30, tipY, cx + s * 18, midY + 4, G);
    if (!outline) p.tri(cx + s * 25, tipY + (up ? 1 : -1), cx + s * 30, tipY, cx + s * 27, tipY + (up ? 5 : -5), D);
  }
  p.ellipse(cx, 25, dive ? 12 : 16, dive ? 22 : 12, W);
  p.tri(cx - 4, dive ? 34 : 28, cx + 4, dive ? 34 : 28, cx, dive ? 40 : 33, W);
  p.circle(cx, dive ? 33 : 18, 6.5, W);
  p.tri(cx - 2, dive ? 37 : 20, cx + 2, dive ? 37 : 20, cx, dive ? 45 : 27, Y);
  if (outline) return;
  for (const s of [-1, 1]) p.circle(cx + s * 2.6, dive ? 32 : 17, 1.1, 0x1d1a18);
  p.ellipse(cx, 27, 8, 4, 0xe6e8ea, 0.8);
}
