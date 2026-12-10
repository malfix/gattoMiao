import Phaser from 'phaser';
import { breedById, type Breed } from '../core/breeds';
import { CAT_VIEWS, POSE_FRAMES, type CatViewName, type PoseName } from '../core/catPose';

/**
 * Procedural cat drawings: one texture per breed × pose × frame, generated on demand.
 *
 * Drawings are designed on a CANVAS_W × CANVAS_H grid ("design units"), side view facing right,
 * feet on GROUND_Y, and rasterised at RES px per unit so they stay crisp when the game canvas is
 * scaled up. Sprites using them must be scaled by `1 / RES` (see CAT_DISPLAY_SCALE).
 */
export const RES = 2;
export const CANVAS_W = 64;
export const CANVAS_H = 44;
/** Feet line in design units: textures are placed with origin (0.5, GROUND_Y / CANVAS_H). */
const GROUND_Y = 43;
export const CAT_ORIGIN_Y = GROUND_Y / CANVAS_H;
export const CAT_DISPLAY_SCALE = 1 / RES;

const OUTLINE = 0x1d1a24;
/** Outline thickness in design units. */
const O = 0.9;

export const catTextureKey = (breedId: string, pose: PoseName, frame = 0, view: CatViewName = 'side') =>
  `cat-${breedId}-${view}-${pose}-${frame}`;
export const catHeadKey = (breedId: string) => `cat-head-${breedId}`;

function shade(color: number, f: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  return Phaser.Display.Color.GetColor(
    Math.min(255, Math.round(c.red * f)),
    Math.min(255, Math.round(c.green * f)),
    Math.min(255, Math.round(c.blue * f)),
  );
}

function mix(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(
    Math.round(ca.red + (cb.red - ca.red) * t),
    Math.round(ca.green + (cb.green - ca.green) * t),
    Math.round(ca.blue + (cb.blue - ca.blue) * t),
  );
}

/**
 * Draws in design units. In outline mode every shape is drawn inflated, in the outline colour:
 * drawing the silhouette twice (outline pass, then fill pass) gives a clean outer contour.
 */
class Pen {
  outline = false;

  constructor(private g: Phaser.GameObjects.Graphics) {}

  private col(c: number): number {
    return this.outline ? OUTLINE : c;
  }

  private get o(): number {
    return this.outline ? O : 0;
  }

  ellipse(x: number, y: number, w: number, h: number, color: number, alpha = 1): this {
    const o = this.o;
    this.g.fillStyle(this.col(color), alpha).fillEllipse(x * RES, y * RES, (w + 2 * o) * RES, (h + 2 * o) * RES);
    return this;
  }

  circle(x: number, y: number, r: number, color: number, alpha = 1): this {
    this.g.fillStyle(this.col(color), alpha).fillCircle(x * RES, y * RES, (r + this.o) * RES);
    return this;
  }

  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, color: number): this {
    const cx = (x1 + x2 + x3) / 3;
    const cy = (y1 + y2 + y3) / 3;
    // Outline: push vertices away from the centroid so every edge moves out by ~O.
    const v = (x: number, y: number): [number, number] => {
      if (!this.outline) return [x * RES, y * RES];
      const l = Math.hypot(x - cx, y - cy) || 1;
      const k = (O * 1.9) / l;
      return [(x + (x - cx) * k) * RES, (y + (y - cy) * k) * RES];
    };
    this.g.fillStyle(this.col(color)).fillTriangle(...v(x1, y1), ...v(x2, y2), ...v(x3, y3));
    return this;
  }

  /** Thick line with round ends. */
  line(x1: number, y1: number, x2: number, y2: number, width: number, color: number, alpha = 1): this {
    const w = width + 2 * this.o;
    this.g.lineStyle(w * RES, this.col(color), alpha).lineBetween(x1 * RES, y1 * RES, x2 * RES, y2 * RES);
    this.g.fillStyle(this.col(color), alpha).fillCircle(x1 * RES, y1 * RES, (w / 2) * RES).fillCircle(x2 * RES, y2 * RES, (w / 2) * RES);
    return this;
  }
}

interface Foot {
  dx: number;
  dy: number;
}

interface PoseParams {
  /** Feet offsets from rest: near front, far front, near back, far back. */
  feet: [Foot, Foot, Foot, Foot];
  bodyDy: number;
  /** Extra body length (dash). */
  stretch: number;
  /** Tail base angle in radians from straight up, positive = leaning back. */
  tailAngle: number;
  /** Total bend along the tail, radians (positive curls forward at the tip). */
  tailCurl: number;
  headDy: number;
  earsBack: boolean;
  eyesClosed: boolean;
  /** Scratch: near front paw raised forward. */
  pawUp: boolean;
}

const f = (dx: number, dy: number): Foot => ({ dx, dy });
const REST: PoseParams = {
  feet: [f(0, 0), f(0, 0), f(0, 0), f(0, 0)],
  bodyDy: 0,
  stretch: 0,
  tailAngle: 0.45,
  tailCurl: -1,
  headDy: 0,
  earsBack: false,
  eyesClosed: false,
  pawUp: false,
};

function poseParams(pose: PoseName, frame: number): PoseParams {
  switch (pose) {
    case 'idle':
      return frame === 0 ? REST : { ...REST, bodyDy: 0.4, tailAngle: 0.25, tailCurl: -1.4, headDy: 0.3 };
    case 'blink':
      return { ...REST, eyesClosed: true };
    case 'run': {
      // Diagonal gait: near front moves with far back.
      const p = (frame / POSE_FRAMES.run) * Math.PI * 2;
      const leg = (ph: number): Foot => f(4.2 * Math.cos(ph), -2.6 * Math.max(0, Math.sin(ph)));
      return {
        ...REST,
        feet: [leg(p), leg(p + Math.PI), leg(p + Math.PI), leg(p)],
        bodyDy: frame % 2 === 1 ? -1 : 0,
        headDy: frame % 2 === 1 ? -0.3 : 0.3,
        tailAngle: 1.05,
        tailCurl: -0.7 + (frame % 2) * 0.3,
      };
    }
    case 'jump':
      return { ...REST, feet: [f(4, -5), f(3, -4), f(-4, -2), f(-3, -1.5)], bodyDy: -1.5, stretch: 1, tailAngle: 0.95, tailCurl: 0.3, headDy: -0.5 };
    case 'fall':
      return { ...REST, feet: [f(4.5, -1), f(3.5, -1.5), f(-4.5, -1), f(-3.5, -1.5)], bodyDy: -1, tailAngle: -0.15, tailCurl: 0.6, earsBack: true };
    case 'dash':
      return { ...REST, feet: [f(8, -4), f(7, -3), f(-8, -3), f(-7, -2)], bodyDy: -1.5, stretch: 6, tailAngle: 1.3, tailCurl: 0.1, earsBack: true, headDy: 0.5 };
    case 'scratch':
      return { ...REST, feet: [f(0, 0), f(2, 0), f(-1, 0), f(0, 0)], bodyDy: 0.6, tailAngle: 0.2, tailCurl: -1.8, pawUp: true, headDy: 0.6 };
  }
}

const BX = 30;
/** Centre x of the front/back views (they are symmetric). */
const CX = CANVAS_W / 2;
const BY = GROUND_Y - 10;
const LEG_W = 3.4;
const FOOT_Y = GROUND_Y - 1;

interface Colors {
  legNear: number;
  legFar: number;
  paw: number;
  tail: number;
}

function colors(b: Breed): Colors {
  const legNear = b.pattern === 'points' ? b.dark : b.fur;
  return {
    legNear,
    legFar: shade(legNear, 0.72),
    paw: b.pattern === 'tuxedo' || b.pattern === 'calico' ? b.light : legNear,
    tail: b.pattern === 'points' ? b.dark : b.fur,
  };
}

/**
 * Tail as a chain of circles from (x0, y0). `angle`: 0 = straight up, positive leans left;
 * `curl` bends it further along its length.
 */
function drawTail(pen: Pen, b: Breed, x0: number, y0: number, angle: number, curl: number, lengthScale = 1): void {
  const tailLen = (b.tail === 'short' ? 7 : 14) * lengthScale;
  const steps = 12;
  let tx = x0;
  let ty = y0;
  const pts: { x: number; y: number; r: number; t: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = -angle - curl * t * t;
    const r = b.tail === 'fluffy' ? 3 + 1.2 * Math.sin(t * Math.PI * 0.9) : b.tail === 'short' ? 2.4 : 2.1 - 0.6 * t;
    pts.push({ x: tx, y: ty, r, t });
    tx += Math.sin(a) * (tailLen / steps);
    ty -= Math.cos(a) * (tailLen / steps);
  }
  const c = colors(b).tail;
  for (const q of pts) pen.circle(q.x, q.y, q.r, c);
  if (pen.outline) return;
  if (b.pattern === 'tabby') for (const q of pts) if (q.t > 0.25 && Math.round(q.t * steps) % 3 === 0) pen.circle(q.x, q.y, q.r * 0.9, b.dark);
  if (b.tail === 'fluffy' || b.pattern === 'calico') {
    const tip = pts[steps]!;
    pen.circle(tip.x, tip.y, tip.r * 0.8, b.pattern === 'calico' ? b.dark : b.light);
  }
}

function claws(pen: Pen, x: number, y: number, dir: 1 | -1 | 0): void {
  if (pen.outline) return;
  for (let i = -1; i <= 1; i++)
    if (dir === 0) pen.line(x + i * 1.3, y - 1.2, x + i * 1.6, y - 3, 0.6, 0xffffff);
    else pen.line(x + dir * 1.5, y + i * 1.3, x + dir * 3.4, y + i * 1.6 - 0.6, 0.6, 0xffffff);
}

type SideHead = 'side' | 'front34' | 'back34';

/**
 * Side and three-quarter views (facing right). 3/4 views foreshorten the body and turn the head
 * towards (front34) or away from (back34) the viewer; in back34 the tail is on the near side.
 */
function drawSideBody(pen: Pen, b: Breed, p: PoseParams, head: SideHead): void {
  const fill = !pen.outline;
  const col = colors(b);
  const k = head === 'side' ? 1 : 0.72;
  const by = BY + p.bodyDy;
  const half = (12 + p.stretch / 2) * k;
  const backX = BX - half + 4 * k;
  const frontX = BX + half - 4 * k;
  // In 3/4 views the far legs are further apart from the near ones.
  const farDx = head === 'side' ? 1.5 : 3;
  const farDy = head === 'front34' ? -1.2 : head === 'back34' ? 0.6 : 0;
  const fx = (dx: number) => dx * (head === 'side' ? 1 : 0.8);

  if (head !== 'back34') drawTail(pen, b, backX - 2, by - 2, p.tailAngle, p.tailCurl);

  // far legs (behind the body)
  const hipY = by + 2;
  const legEnd = (hx: number, ft: Foot, dy = 0) => ({ x: hx + fx(ft.dx), y: FOOT_Y + ft.dy + dy });
  const farFront = legEnd(frontX + farDx, p.feet[1], farDy);
  const farBack = legEnd(backX + farDx, p.feet[3], farDy);
  pen.line(frontX + farDx, hipY + farDy, farFront.x, farFront.y, LEG_W, col.legFar);
  pen.line(backX + farDx, hipY + farDy, farBack.x, farBack.y, LEG_W, col.legFar);

  // body
  const bodyW = 2 * half + (b.longFur ? 2 : 0) + (head === 'side' ? 0 : 3);
  const bodyH = 12 + (b.longFur ? 2 : 0) + (head === 'side' ? 0 : 1);
  pen.ellipse(BX, by, bodyW, bodyH, b.fur);
  if (b.longFur) for (let i = 0; i < 4; i++) pen.tri(BX - 8 * k + i * 5 * k, by + 5, BX - 5 * k + i * 5 * k, by + 5, BX - 6.5 * k + i * 5 * k, by + 8.5, b.fur);
  if (fill) {
    if (b.pattern === 'solid' || b.pattern === 'tabby') pen.ellipse(BX + 1, by + 3.5, bodyW * 0.6, 4, b.light, 0.8);
    if (b.pattern === 'tabby')
      for (let i = 0; i < 4; i++) {
        const sx = BX - 7 * k + i * 4.5 * k + p.stretch * 0.2 * i;
        pen.line(sx, by - bodyH / 2 + 0.8, sx - 1.5, by + 0.5, 1.5, b.dark, 0.9);
      }
    if (b.pattern === 'points') pen.ellipse(BX - 1, by - 3, bodyW * 0.7, 4, shade(b.fur, 0.88), 0.9);
    if (b.pattern === 'calico') {
      pen.ellipse(BX - 4 * k, by - 2, 11 * k, 7, b.patch);
      pen.ellipse(BX + 4 * k, by - 3.5, 7 * k, 4.5, b.dark);
      pen.ellipse(BX - 9 * k, by + 1, 5, 4, b.dark);
    }
  }

  // near legs
  const nearBack = legEnd(backX, p.feet[2]);
  pen.ellipse(backX + 0.5, hipY - 1, 8, 9, b.pattern === 'points' ? shade(b.fur, 0.9) : b.fur); // thigh
  pen.line(backX, hipY + 1, nearBack.x, nearBack.y, LEG_W + 0.4, col.legNear);
  const hx = BX + half + (head === 'side' ? 2.5 : 1) + p.stretch * 0.15;
  const hy = by - 9 + p.headDy + (head === 'front34' ? 1 : 0);
  const nearFront = p.pawUp ? { x: hx + 7, y: hy + 6 } : legEnd(frontX, p.feet[0]);
  pen.line(frontX, hipY, nearFront.x, nearFront.y, LEG_W, col.legNear);
  if (fill) {
    for (const ft of [farFront, farBack]) pen.ellipse(ft.x + 0.8, ft.y + 0.3, 3.6, 2.2, shade(col.paw, 0.8));
    for (const ft of [nearBack, nearFront]) pen.ellipse(ft.x + 0.8, ft.y + 0.3, 4, 2.4, col.paw);
    if (p.pawUp) claws(pen, nearFront.x, nearFront.y, 1);
  }

  if (head === 'back34') drawTail(pen, b, backX - 1, by - 3, p.tailAngle * 0.6, p.tailCurl);

  // bib, ruff, head
  if (fill && b.pattern === 'tuxedo' && head !== 'back34') pen.ellipse(hx - 2.5, hy + 7, 7, 8, b.light);
  if (b.longFur) pen.circle(hx - 4, hy + 5, 5.5, b.pattern === 'tabby' && head !== 'back34' ? b.light : b.fur);
  if (head === 'side') drawHead(pen, b, hx, hy, p.earsBack, p.eyesClosed);
  else if (head === 'front34') drawFaceHead(pen, b, hx, hy, p.earsBack, p.eyesClosed, 0.6);
  else drawBackHead(pen, b, hx - 1, hy, p.earsBack, -0.5);
}

/** Feet of the front/back views: [right front, left front, right hind, left hind] offsets in screen space. */
function endOnFeet(p: PoseParams, towardsViewer: boolean): { x: number; y: number }[] {
  // A foot stepping forward (dx > 0) comes towards the viewer in the front view: a bit lower on screen.
  const spread = p.earsBack ? 1.6 : 0;
  const s = towardsViewer ? 0.15 : -0.15;
  return p.feet.map((ft, i) => ({
    x: (i % 2 === 0 ? 1 : -1) * spread,
    y: Math.max(-5, ft.dy * 0.8 + ft.dx * s),
  }));
}

/** Facing the viewer (walking down the screen). */
function drawFront(pen: Pen, b: Breed, p: PoseParams): void {
  const fill = !pen.outline;
  const col = colors(b);
  const by = BY + p.bodyDy;
  const feet = endOnFeet(p, true);
  const hy = by - 8 + p.headDy;

  // Tail behind the body: base hidden, only the tip peeks out above the shoulder, swaying.
  drawTail(pen, b, CX + 3, by - 2, -0.35 - (p.tailAngle - 0.45) * 0.4, p.tailCurl * 0.25, 0.8);

  // hind legs (far), at the sides
  for (const [i, side] of [[2, 1], [3, -1]] as const) {
    const x = CX + side * 6.5;
    const f = { x: x + feet[i]!.x * side, y: FOOT_Y + feet[i]!.y * 0.6 - 0.8 };
    pen.line(x, by, f.x, f.y, LEG_W, col.legFar);
    if (fill) pen.ellipse(f.x, f.y + 0.3, 3.6, 2.2, shade(col.paw, 0.8));
  }

  const bodyW = 17 + (b.longFur ? 3 : 0);
  pen.ellipse(CX, by + 0.5, bodyW, 13 + (b.longFur ? 2 : 0), b.fur);
  if (fill) {
    if (b.pattern === 'tuxedo') pen.ellipse(CX, by + 1.5, 9, 10, b.light);
    else if (b.pattern === 'solid' || b.pattern === 'tabby') pen.ellipse(CX, by + 2, 8, 8, b.light, 0.75);
    if (b.pattern === 'tabby') for (const s of [-1, 1]) pen.line(CX + s * 6, by - 3, CX + s * 7, by + 1, 1.4, b.dark, 0.9);
    if (b.pattern === 'calico') {
      pen.ellipse(CX - 5, by - 1, 6, 7, b.patch);
      pen.ellipse(CX + 6, by + 2, 4, 4, b.dark);
    }
    if (b.pattern === 'points') pen.ellipse(CX, by - 3, 12, 4, shade(b.fur, 0.9), 0.8);
  }

  // front legs (near)
  for (const [i, side] of [[0, 1], [1, -1]] as const) {
    const x = CX + side * 3.2;
    const raised = p.pawUp && side === 1;
    const f = raised ? { x: CX + 7.5, y: hy + 5 } : { x: x + feet[i]!.x * side, y: FOOT_Y + feet[i]!.y };
    pen.line(x, by, f.x, f.y, LEG_W, col.legNear);
    if (fill) {
      pen.ellipse(f.x, f.y + 0.3, 4, 2.6, col.paw);
      if (raised) claws(pen, f.x, f.y, 0);
    }
  }

  if (b.longFur) pen.ellipse(CX, by - 2, 15, 8, b.pattern === 'tabby' ? b.light : b.fur);
  drawFaceHead(pen, b, CX, hy, p.earsBack, p.eyesClosed, 0);
}

/** Facing away (walking up the screen). */
function drawBack(pen: Pen, b: Breed, p: PoseParams): void {
  const fill = !pen.outline;
  const col = colors(b);
  const by = BY + p.bodyDy;
  const feet = endOnFeet(p, false);
  const hy = by - 9 + p.headDy;

  // front legs (far), mostly hidden by the body
  for (const [i, side] of [[0, 1], [1, -1]] as const) {
    const x = CX + side * 3.2;
    const raised = p.pawUp && side === 1;
    const f = raised ? { x: CX + 8, y: hy - 1 } : { x: x + feet[i]!.x * side, y: FOOT_Y + feet[i]!.y * 0.6 - 0.8 };
    pen.line(x, by - (raised ? 3 : 0), f.x, f.y, LEG_W, col.legFar);
    if (fill && raised) claws(pen, f.x, f.y, 0);
  }

  drawBackHead(pen, b, CX, hy, p.earsBack, 0);

  const bodyW = 18 + (b.longFur ? 3 : 0);
  if (b.longFur) pen.ellipse(CX, by - 4, 14, 7, b.fur);
  pen.ellipse(CX, by + 0.5, bodyW, 13 + (b.longFur ? 2 : 0), b.fur);
  if (fill) {
    if (b.pattern === 'tabby') for (let i = 0; i < 3; i++) pen.ellipse(CX, by - 4 + i * 3.3, 12 - i, 1.4, b.dark, 0.9);
    if (b.pattern === 'calico') {
      pen.ellipse(CX + 4, by - 2, 8, 7, b.patch);
      pen.ellipse(CX - 4, by + 1, 5, 4, b.dark);
    }
    if (b.pattern === 'points') pen.ellipse(CX, by - 3, 13, 5, shade(b.fur, 0.86), 0.9);
  }

  // hind legs (near) with thighs
  for (const [i, side] of [[2, 1], [3, -1]] as const) {
    const x = CX + side * 5;
    pen.ellipse(x, by + 1.5, 7.5, 9, b.pattern === 'points' ? shade(b.fur, 0.9) : b.fur);
    const f = { x: x + side * 0.5 + feet[i]!.x * side, y: FOOT_Y + feet[i]!.y };
    pen.line(x, by + 3, f.x, f.y, LEG_W + 0.4, col.legNear);
    if (fill) pen.ellipse(f.x, f.y + 0.3, 4, 2.6, col.paw);
  }

  // the tail is the star of this view
  drawTail(pen, b, CX, by - 1, -(p.tailAngle - 0.45) * 0.9, p.tailCurl * 0.6);
}

/** Head centred at (hx, hy), side view facing right. Shared by the body drawing and the HUD icon. */
function drawHead(pen: Pen, b: Breed, hx: number, hy: number, earsBack: boolean, eyesClosed: boolean): void {
  const fill = !pen.outline;
  const r = b.ears === 'folded' ? 8.4 : 7.8;
  const earColor = b.pattern === 'points' ? b.dark : b.pattern === 'calico' ? b.patch : b.fur;
  const back = earsBack ? -3 : 0;
  const earH = b.ears === 'big' ? 13.5 : 11.5;
  const inner = mix(b.nose, 0xffffff, 0.35);

  if (b.ears === 'folded') {
    pen.ellipse(hx - 3.5, hy - r + 1.2, 6, 3.4, earColor);
    pen.ellipse(hx + 2.8, hy - r + 0.8, 6, 3.4, earColor);
  } else {
    // back ear, then front ear
    pen.tri(hx - 6.5, hy - 3, hx - 5 + back, hy - earH, hx - 0.5, hy - 6.5, earColor);
    pen.tri(hx + 0, hy - 6.8, hx + 4 + back, hy - earH - 0.5, hx + 6.8, hy - 3, earColor);
    if (fill) {
      pen.tri(hx + 1.6, hy - 6, hx + 4 + back, hy - earH + 2.5, hx + 5.4, hy - 4, inner);
      if (b.ears === 'tufted') {
        pen.line(hx + 4 + back, hy - earH - 0.5, hx + 4.6 + back, hy - earH - 3, 0.8, b.dark);
        pen.line(hx - 5 + back, hy - earH, hx - 5.4 + back, hy - earH - 2.5, 0.8, b.dark);
      }
    }
  }

  pen.circle(hx, hy, r, b.fur);
  if (b.longFur) pen.ellipse(hx - 1, hy + 4, 13, 7, b.fur); // fluffy cheeks
  if (!fill) return;

  if (b.pattern === 'calico') pen.ellipse(hx - 3, hy - 3, 8, 7, b.patch);
  if (b.pattern === 'points') pen.circle(hx + 3.5, hy + 1.5, 5.2, b.dark, 0.85);
  if (b.pattern === 'tuxedo' || b.pattern === 'calico') pen.ellipse(hx + 4.5, hy + 3.2, 7.5, 5, b.light);
  if (b.pattern === 'solid' || b.pattern === 'tabby') pen.ellipse(hx + 4.5, hy + 3.2, 6.5, 4, b.light, 0.75);
  if (b.pattern === 'tabby') {
    pen.line(hx - 1.5, hy - r + 1.5, hx - 1, hy - 4.5, 1.1, b.dark);
    pen.line(hx + 1, hy - r + 1.2, hx + 1.2, hy - 4.8, 1.1, b.dark);
    pen.line(hx - 4, hy - r + 2.5, hx - 3, hy - 4, 1.1, b.dark);
    pen.line(hx - 6.5, hy + 1, hx - 3.5, hy + 0.5, 1, b.dark);
  }

  eye(pen, b, hx + 3.4, hy - 1, eyesClosed, 0.4);
  // nose, mouth, whiskers
  pen.tri(hx + 7.2, hy + 1.6, hx + 8.6, hy + 1.6, hx + 7.9, hy + 2.6, b.nose);
  pen.line(hx + 7.9, hy + 2.8, hx + 7.3, hy + 3.8, 0.5, OUTLINE, 0.6);
  const w = whiskerColor(b);
  pen.line(hx + 6, hy + 3, hx + 11.5, hy + 2, 0.45, w, 0.8);
  pen.line(hx + 6, hy + 3.6, hx + 11.5, hy + 4.4, 0.45, w, 0.8);
}

const whiskerColor = (b: Breed) => (b.fur < 0x606060 && b.pattern !== 'tuxedo' ? 0x9a92a8 : 0xffffff);

function eye(pen: Pen, b: Breed, ex: number, ey: number, closed: boolean, look: number): void {
  if (closed) {
    pen.line(ex - 1.5, ey + 0.4, ex + 1.5, ey + 0.4, 0.8, OUTLINE);
    return;
  }
  pen.ellipse(ex, ey, 3.3, 3.7, b.eye);
  pen.ellipse(ex + look, ey, 1.2, 3, OUTLINE);
  pen.circle(ex - 0.5, ey - 0.9, 0.55, 0xffffff);
}

/** Ears of the front/back heads, mirrored around hx + shift. */
function earsFrontBack(pen: Pen, b: Breed, hx: number, hy: number, r: number, earsBack: boolean, shift: number, inside: boolean): void {
  const earColor = b.pattern === 'points' ? b.dark : b.pattern === 'calico' ? b.patch : b.fur;
  const earH = b.ears === 'big' ? 13.5 : 11.5;
  const out = earsBack ? 2.5 : 0; // flattened ears point sideways
  const inner = mix(b.nose, 0xffffff, 0.35);
  for (const s of [-1, 1]) {
    const x = hx + shift * 0.5;
    if (b.ears === 'folded') {
      pen.ellipse(x + s * 3.6, hy - r + 1.4, 5.5, 3.2, earColor);
      continue;
    }
    pen.tri(x + s * 1.2, hy - r + 1.5, x + s * (5 + out), hy - earH + (earsBack ? 3 : 0), x + s * 7, hy - 2.5, earColor);
    if (pen.outline) continue;
    if (inside) pen.tri(x + s * 2.4, hy - r + 2.6, x + s * (5 + out), hy - earH + 2.5 + (earsBack ? 3 : 0), x + s * 5.8, hy - 3.2, inner);
    if (b.ears === 'tufted') pen.line(x + s * (5 + out), hy - earH, x + s * (5.3 + out), hy - earH - 2.6, 0.8, b.dark);
  }
}

/** Head seen from the front; `turn` (−1..1) shifts the face sideways for 3/4 views. */
function drawFaceHead(pen: Pen, b: Breed, hx: number, hy: number, earsBack: boolean, eyesClosed: boolean, turn: number): void {
  const fill = !pen.outline;
  const r = b.ears === 'folded' ? 8.6 : 8;
  earsFrontBack(pen, b, hx, hy, r, earsBack, turn * 2, true);
  pen.circle(hx, hy, r, b.fur);
  if (b.longFur) pen.ellipse(hx, hy + 4, 17, 7, b.fur);
  if (!fill) return;
  const fx = hx + turn * 2.6; // face centre
  if (b.pattern === 'calico') pen.ellipse(hx - 3.5, hy - 3, 7, 7, b.patch);
  if (b.pattern === 'points') pen.ellipse(fx, hy + 1.8, 10, 9, b.dark, 0.85);
  if (b.pattern === 'tuxedo' || b.pattern === 'calico') pen.ellipse(fx, hy + 3.4, 8, 5, b.light);
  if (b.pattern === 'solid' || b.pattern === 'tabby') pen.ellipse(fx, hy + 3.4, 7.5, 4.4, b.light, 0.75);
  if (b.pattern === 'tabby') for (const dx of [-2, 0, 2]) pen.line(fx + dx, hy - r + 1.5, fx + dx * 0.8, hy - 4.2, 1.1, b.dark);
  const eyeGap = 3.1 * (1 - Math.abs(turn) * 0.25);
  eye(pen, b, fx - eyeGap, hy - 0.5, eyesClosed, turn * 0.6);
  eye(pen, b, fx + eyeGap, hy - 0.5, eyesClosed, turn * 0.6);
  pen.tri(fx - 1, hy + 2, fx + 1, hy + 2, fx, hy + 3, b.nose);
  pen.line(fx, hy + 3.1, fx - 1.1, hy + 4.1, 0.5, OUTLINE, 0.6);
  pen.line(fx, hy + 3.1, fx + 1.1, hy + 4.1, 0.5, OUTLINE, 0.6);
  const w = whiskerColor(b);
  for (const s of [-1, 1]) {
    const len = 6 * (1 + s * turn * 0.35);
    pen.line(fx + s * 2.5, hy + 3, fx + s * (2.5 + len), hy + 2.2, 0.45, w, 0.8);
    pen.line(fx + s * 2.5, hy + 3.6, fx + s * (2.5 + len), hy + 4.4, 0.45, w, 0.8);
  }
}

/** Head seen from behind (no face); `turn` shifts the ears for 3/4 views. */
function drawBackHead(pen: Pen, b: Breed, hx: number, hy: number, earsBack: boolean, turn: number): void {
  const r = b.ears === 'folded' ? 8.6 : 8;
  earsFrontBack(pen, b, hx, hy, r, earsBack, turn * 2, false);
  pen.circle(hx, hy, r, b.fur);
  if (b.longFur) pen.ellipse(hx, hy + 4, 16, 7, b.fur);
  if (pen.outline) return;
  if (b.pattern === 'tabby') for (const dx of [-2.5, 0, 2.5]) pen.line(hx + dx, hy - r + 1.2, hx + dx * 0.9, hy - 1, 1.2, b.dark);
  if (b.pattern === 'calico') pen.ellipse(hx + 3, hy - 2, 8, 8, b.patch);
  if (b.pattern === 'points') pen.ellipse(hx, hy - 2, 9, 7, shade(b.fur, 0.88), 0.9);
}

function draw(g: Phaser.GameObjects.Graphics, fn: (pen: Pen) => void): void {
  const pen = new Pen(g);
  pen.outline = true;
  fn(pen);
  pen.outline = false;
  fn(pen);
}

function drawView(pen: Pen, b: Breed, view: CatViewName, p: PoseParams): void {
  if (view === 'front') drawFront(pen, b, p);
  else if (view === 'back') drawBack(pen, b, p);
  else drawSideBody(pen, b, p, view);
}

/** Generates (once) the HUD head icon of a breed. */
export function ensureCatHead(scene: Phaser.Scene, breedId: string): void {
  const b = breedById(breedId);
  if (scene.textures.exists(catHeadKey(b.id))) return;
  const g = scene.make.graphics({}, false);
  draw(g, (pen) => drawHead(pen, b, 13, 16, false, false));
  g.generateTexture(catHeadKey(b.id), 28 * RES, 26 * RES);
  g.destroy();
}

/** Generates (once) every view × pose texture of a breed, plus its head icon. Cheap to call again. */
export function ensureCatTextures(scene: Phaser.Scene, breedId: string): void {
  const b = breedById(breedId);
  ensureCatHead(scene, b.id);
  if (scene.textures.exists(catTextureKey(b.id, 'idle', 0, 'back'))) return;
  const g = scene.make.graphics({}, false);
  for (const view of CAT_VIEWS)
    for (const pose of Object.keys(POSE_FRAMES) as PoseName[])
      for (let i = 0; i < POSE_FRAMES[pose]; i++) {
        g.clear();
        draw(g, (pen) => drawView(pen, b, view, poseParams(pose, i)));
        g.generateTexture(catTextureKey(b.id, pose, i, view), CANVAS_W * RES, CANVAS_H * RES);
      }
  g.destroy();
}
