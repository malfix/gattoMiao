/**
 * The boss bird (seagull, and the crow of world 2), drawn in profile facing right with the outlined
 * Pen of canvasKit; the renderer mirrors it to fly left. Registered in render/outdoorTextures.ts.
 *
 * Pen design units: 64 × 64. Standing frames put the feet at y 60; flying frames centre the body at
 * GULL_BODY (the sprite rotates around it in the dive).
 */
import type { Pen, Pt } from './canvasKit';

export const GULL_W = 64;
export const GULL_H = 64;
export const GULL_FEET_Y = 60;
/** Centre of the body in the flying frames. */
export const GULL_BODY: Pt = [30, 32];

/** Wingbeat: 6 frames, arm leading and hand lagging (the hand stays up while the arm starts down). */
export const GULL_FLAP_FRAMES = 6;
/** Frame indices after the wingbeat. */
export const GULL_GLIDE = 6;
export const GULL_DIVE = 7;
/** Wings thrown up and forward, legs out, tail fanned: braking, landing and taking off. */
export const GULL_FLARE = 8;
/** Standing dazed after the dive, two head poses to sway between. */
export const GULL_DAZED = 9;
export const GULL_FRAMES = 11;

export interface GullPalette {
  body: number;
  /** Back and folded wing. */
  mantle: number;
  wing: number;
  farWing: number;
  tips: number;
  beak: number;
  /** Red spot on the beak (gull) or none (crow: same as beak). */
  spot: number;
  legs: number;
  eye: number;
  /** Feather speckles of the wingtips. */
  mirror: number;
}

export const GULL_PALETTE: GullPalette = {
  body: 0xf7f7f2,
  mantle: 0xa3adb8,
  wing: 0xb6c0ca,
  farWing: 0x87919c,
  tips: 0x24242a,
  beak: 0xf4c234,
  spot: 0xd8342a,
  legs: 0xeeb0a0,
  eye: 0xf2d24a,
  mirror: 0xffffff,
};

export const CROW_PALETTE: GullPalette = {
  body: 0x34323e,
  mantle: 0x2a2833,
  wing: 0x3e3c4a,
  farWing: 0x24222c,
  tips: 0x17151c,
  beak: 0x4a4652,
  spot: 0x4a4652,
  legs: 0x2e2c34,
  eye: 0xe8e2c8,
  mirror: 0x5a5870,
};

/** The owl of world 4: tawny, with big orange eyes. */
export const OWL_PALETTE: GullPalette = {
  body: 0xd2ac78,
  mantle: 0x8a6038,
  wing: 0x9c7046,
  farWing: 0x6e4a2a,
  tips: 0x3a2614,
  beak: 0x5a4a3a,
  spot: 0x5a4a3a,
  legs: 0xd8b880,
  eye: 0xff9a1a,
  mirror: 0xead2a2,
};

const DARK = 0x1d1a18;
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const add = (a: Pt, dx: number, dy: number): Pt => [a[0] + dx, a[1] + dy];

/**
 * One wing seen from the side. `arm` and `hand` are elevations in -1 (down) .. 1 (up); at 0 the
 * wing points at the camera and only its chord shows. `reach` shortens the hand (folded on the
 * upstroke), `sweep` moves the tip back (positive) or forward (negative).
 */
function wing(p: Pen, pal: GullPalette, root: Pt, arm: number, hand: number, far: boolean, reach = 1, sweep = 0): void {
  const col = far ? pal.farWing : pal.wing;
  const front = add(root, 6, -0.5);
  const back = add(root, -7, 1);
  const elbow = add(root, -3 - 2 * sweep, -13 * arm);
  const tip = add(elbow, (-8 - 6 * sweep) * reach + 3 * (1 - Math.abs(hand)), -15 * hand * reach);
  // Leading edge bulges ahead of the elbow; trailing edge is fuller (secondaries).
  const elbowF = add(elbow, 3.5, arm > 0 ? 0.5 : -0.5);
  const elbowB = add(elbow, -6, arm > 0 ? 3 : -3);
  p.poly([front, elbowF, tip, elbowB, back], col);
  if (p.outline) return;
  // Black primaries with white "mirror" spots, a lighter covert band along the leading edge.
  const h1 = lerp(elbowF, tip, 0.55);
  const h2 = lerp(elbowB, tip, 0.5);
  p.poly([h1, tip, h2], pal.tips);
  const m = lerp(lerp(h1, h2, 0.5), tip, 0.55);
  p.circle(m[0], m[1], 0.9, pal.mirror, 0.9);
  p.poly([front, elbowF, lerp(elbowF, elbowB, 0.3), lerp(front, back, 0.3)], 0xffffff, far ? 0.08 : 0.22);
}

/** Body, tail, head and beak of the flying bird. `stretch` pushes the head forward (dive). */
function flyingBody(p: Pen, pal: GullPalette, opts: { stretch?: number; open?: boolean; legs?: boolean; fan?: boolean } = {}): void {
  const s = opts.stretch ?? 0;
  const [bx, by] = GULL_BODY;
  // Tail: a wedge, fanned when braking.
  if (opts.fan) p.poly([[bx - 9, by - 2], [bx - 22, by + 1], [bx - 20, by + 7], [bx - 9, by + 4]], pal.body);
  else p.poly([[bx - 9, by - 2.5], [bx - 20, by - 1], [bx - 19.5, by + 2.5], [bx - 9, by + 3]], pal.body);
  if (opts.legs) {
    for (const dx of [-1.5, 1.5]) {
      p.line(bx - 2 + dx, by + 4, bx - 1 + dx, by + 11, 1.4, pal.legs);
      p.poly([[bx - 2.5 + dx, by + 11], [bx + 2.5 + dx, by + 11.5], [bx - 0.5 + dx, by + 13]], pal.legs);
    }
  } else if (!p.outline) {
    // Legs tucked under the tail.
    p.line(bx - 5, by + 4.2, bx - 10, by + 4.8, 1.3, pal.legs, 0.9);
  }
  p.ellipse(bx, by, 27 + s * 3, 12.5 - s, pal.body, 1, -0.04);
  // Neck and head.
  const hx = bx + 12 + s * 4;
  const hy = by - 4 + s * 2;
  p.ellipse(bx + 8 + s * 2, by - 2.5 + s, 10, 9, pal.body);
  p.circle(hx, hy, 5.8, pal.body);
  // Beak: hooked, with the red spot on the lower mandible.
  if (opts.open) {
    p.poly([[hx + 4, hy - 1.4], [hx + 12.5, hy - 0.4], [hx + 11.5, hy + 0.9], [hx + 4.5, hy + 0.6]], pal.beak);
    p.poly([[hx + 4.5, hy + 1], [hx + 10.5, hy + 3.4], [hx + 4.5, hy + 2.6]], pal.beak);
  } else p.poly([[hx + 4, hy - 1.2], [hx + 12, hy], [hx + 11.6, hy + 1.6], [hx + 10.2, hy + 1.2], [hx + 4.4, hy + 2]], pal.beak);
  if (p.outline) return;
  p.circle(hx + (opts.open ? 9.5 : 9.6), hy + (opts.open ? 2.3 : 1.3), 0.8, pal.spot);
  // Mantle: the grey back, and a soft shadow under the belly.
  p.ellipse(bx - 2, by - 3.4, 20, 5.5, pal.mantle, 1, -0.05);
  p.ellipse(bx + 1, by + 3.6, 18, 3.6, 0x000000, 0.08);
  // Eye with a stern brow: it is a boss.
  p.circle(hx + 1.6, hy - 1.2, 1.25, pal.eye);
  p.circle(hx + 1.9, hy - 1.2, 0.65, DARK);
  p.circle(hx + 1.3, hy - 1.7, 0.35, 0xffffff);
  p.line(hx - 0.6, hy - 3.3, hx + 3.6, hy - 2.2, 0.9, DARK, 0.85);
}

/** Wingbeat: [arm, hand, reach] per frame. */
const FLAP: readonly [number, number, number][] = [
  [0.95, 0.75, 1],
  [0.45, 0.95, 1],
  [-0.25, 0.3, 1],
  [-0.85, -0.55, 1],
  [-0.55, -0.95, 0.75],
  [0.25, -0.35, 0.7],
];

function flying(p: Pen, pal: GullPalette, arm: number, hand: number, reach: number, sweep = 0, body: Parameters<typeof flyingBody>[2] = {}): void {
  const root: Pt = [GULL_BODY[0] + 1, GULL_BODY[1] - 3.5];
  wing(p, pal, add(root, 2.5, -1.5), arm * 0.9, hand * 0.9, true, reach * 0.85, sweep);
  flyingBody(p, pal, body);
  wing(p, pal, root, arm, hand, false, reach, sweep);
}

function diving(p: Pen, pal: GullPalette): void {
  // Wings folded tight along the body, tips trailing past the tail.
  const [bx, by] = GULL_BODY;
  p.poly([[bx + 5, by - 5], [bx - 24, by - 4.5], [bx - 4, by - 1]], pal.farWing);
  flyingBody(p, pal, { stretch: 1, open: true });
  p.poly([[bx + 6, by - 3.5], [bx - 4, by - 5.8], [bx - 26, by - 2.5], [bx - 6, by + 1.5]], pal.wing);
  if (p.outline) return;
  p.poly([[bx - 14, by - 4.6], [bx - 26, by - 2.5], [bx - 15, by - 1.4]], pal.tips);
  p.circle(bx - 21, by - 2.8, 0.8, pal.mirror, 0.9);
}

function standing(p: Pen, pal: GullPalette, sway: boolean): void {
  const fy = GULL_FEET_Y;
  /** The standing pose was laid out with the feet at y 44. */
  const o = GULL_FEET_Y - 44;
  // Legs and webbed feet.
  for (const [x0, x1] of [[26, 25], [31, 32]] as const) {
    p.line(x0, 36 + o, x1, fy - 0.8, 1.6, pal.legs);
    p.poly([[x1 - 3, fy], [x1 + 3.5, fy], [x1 + 0.5, fy - 2]], pal.legs);
  }
  // Body tilted (chest up), folded wing on top, black primaries over the tail.
  p.poly([[16, 34 + o], [6, 37.5 + o], [7, 40 + o], [17, 37.5 + o]], pal.body);
  p.ellipse(27, 31 + o, 26, 15, pal.body, 1, -0.32);
  p.poly([[19, 30 + o], [5, 37 + o], [8, 38.5 + o], [21, 35 + o]], pal.tips);
  p.ellipse(25, 29.5 + o, 21, 10, pal.mantle, 1, -0.3);
  // Neck and head; the dazed head droops and turns.
  const hx = sway ? 38.5 : 39.5;
  const hy = (sway ? 19.5 : 18) + o;
  p.ellipse(35, 24 + o, 9.5, 12, pal.body, 1, 0.25);
  p.circle(hx, hy, 6.2, pal.body);
  const tilt = sway ? 0.35 : 0;
  const bk = (dx: number, dy: number): Pt => [hx + dx * Math.cos(tilt) - dy * Math.sin(tilt), hy + dx * Math.sin(tilt) + dy * Math.cos(tilt)];
  p.poly([bk(4, -1.2), bk(12, 0), bk(11.6, 1.6), bk(10.2, 1.2), bk(4.4, 2)], pal.beak);
  if (p.outline) return;
  const spot = bk(9.6, 1.3);
  p.circle(spot[0], spot[1], 0.8, pal.spot);
  p.circle(30, 27 + o, 1, pal.mirror, 0.9);
  p.circle(14, 35.5 + o, 0.8, pal.mirror, 0.9);
  // Spiral (frame A) or crossed (frame B) eye: dazed.
  const [ex, ey] = bk(1.8, -1.4);
  if (sway) {
    p.line(ex - 1.3, ey - 1.3, ex + 1.3, ey + 1.3, 0.8, DARK);
    p.line(ex - 1.3, ey + 1.3, ex + 1.3, ey - 1.3, 0.8, DARK);
  } else {
    p.circle(ex, ey, 1.6, DARK);
    p.circle(ex, ey, 1.05, 0xffffff);
    p.circle(ex + 0.25, ey - 0.15, 0.55, DARK);
  }
  // Tongue out on the drooping head.
  if (sway) {
    const t = bk(8, 2.6);
    p.ellipse(t[0], t[1], 2.6, 1.4, 0xe06a7a, 1, tilt);
  }
}

export function drawGull(p: Pen, frame: number, pal: GullPalette = GULL_PALETTE): void {
  if (frame < GULL_FLAP_FRAMES) {
    const [arm, hand, reach] = FLAP[frame]!;
    return flying(p, pal, arm, hand, reach);
  }
  if (frame === GULL_GLIDE) return flying(p, pal, 0.5, 0.35, 1, 0.3);
  if (frame === GULL_DIVE) return diving(p, pal);
  if (frame === GULL_FLARE) return flying(p, pal, 1, 0.85, 1, -0.6, { legs: true, fan: true, open: true });
  return standing(p, pal, frame === GULL_DAZED + 1);
}
