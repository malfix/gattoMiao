import Phaser from 'phaser';
import { breedById, type Breed } from '../core/breeds';
import { POSE_FRAMES, type PoseName } from '../core/catPose';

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

export const catTextureKey = (breedId: string, pose: PoseName, frame = 0) => `cat-${breedId}-${pose}-${frame}`;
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
const BY = GROUND_Y - 10;
const LEG_W = 3.4;

/** Everything that defines the silhouette; drawn twice (outline, then fill). */
function drawCatBody(pen: Pen, b: Breed, p: PoseParams): void {
  const fill = !pen.outline;
  const by = BY + p.bodyDy;
  const half = 12 + p.stretch / 2;
  const backX = BX - half + 4;
  const frontX = BX + half - 4;
  const legNear = b.pattern === 'points' ? b.dark : b.fur;
  const legFar = shade(legNear, 0.72);
  const paw = b.pattern === 'tuxedo' || b.pattern === 'calico' ? b.light : legNear;

  // --- tail: a chain of circles bending along its length
  const tailLen = b.tail === 'short' ? 7 : 14;
  const steps = 12;
  let tx = backX - 2;
  let ty = by - 2;
  const tailPts: { x: number; y: number; r: number; t: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = -p.tailAngle - p.tailCurl * t * t; // 0 = up, negative = towards the back (left)
    const r = b.tail === 'fluffy' ? 3 + 1.2 * Math.sin(t * Math.PI * 0.9) : b.tail === 'short' ? 2.4 : 2.1 - 0.6 * t;
    tailPts.push({ x: tx, y: ty, r, t });
    tx += Math.sin(a) * (tailLen / steps);
    ty -= Math.cos(a) * (tailLen / steps);
  }
  const tailColor = b.pattern === 'points' ? b.dark : b.fur;
  for (const q of tailPts) pen.circle(q.x, q.y, q.r, tailColor);
  if (fill) {
    if (b.pattern === 'tabby') for (const q of tailPts) if (q.t > 0.25 && Math.round(q.t * steps) % 3 === 0) pen.circle(q.x, q.y, q.r * 0.9, b.dark);
    if (b.tail === 'fluffy' || b.pattern === 'calico') {
      const tip = tailPts[steps]!;
      pen.circle(tip.x, tip.y, tip.r * 0.8, b.pattern === 'calico' ? b.dark : b.light);
    }
  }

  // --- legs on the far side (behind the body)
  const hipY = by + 2;
  const footY = GROUND_Y - 1;
  const legEnd = (hx: number, ft: Foot) => ({ x: hx + ft.dx, y: footY + ft.dy });
  const farFront = legEnd(frontX + 1.5, p.feet[1]);
  const farBack = legEnd(backX + 1.5, p.feet[3]);
  pen.line(frontX + 1.5, hipY, farFront.x, farFront.y, LEG_W, legFar);
  pen.line(backX + 1.5, hipY, farBack.x, farBack.y, LEG_W, legFar);

  // --- body
  const bodyW = 2 * half + (b.longFur ? 2 : 0);
  const bodyH = 12 + (b.longFur ? 2 : 0);
  pen.ellipse(BX, by, bodyW, bodyH, b.fur);
  if (b.longFur) {
    // shaggy underside
    for (let i = 0; i < 4; i++) pen.tri(BX - 8 + i * 5, by + 5, BX - 5 + i * 5, by + 5, BX - 6.5 + i * 5, by + 8.5, b.fur);
  }
  if (fill) {
    if (b.pattern === 'solid' || b.pattern === 'tabby') pen.ellipse(BX + 1, by + 3.5, bodyW * 0.6, 4, b.light, 0.8);
    if (b.pattern === 'tabby')
      for (let i = 0; i < 4; i++) {
        const sx = BX - 7 + i * 4.5 + p.stretch * 0.2 * i;
        pen.line(sx, by - bodyH / 2 + 0.8, sx - 1.5, by + 0.5, 1.5, b.dark, 0.9);
      }
    if (b.pattern === 'points') pen.ellipse(BX - 1, by - 3, bodyW * 0.7, 4, shade(b.fur, 0.88), 0.9);
    if (b.pattern === 'calico') {
      pen.ellipse(BX - 4, by - 2, 11, 7, b.patch);
      pen.ellipse(BX + 4, by - 3.5, 7, 4.5, b.dark);
      pen.ellipse(BX - 9, by + 1, 5, 4, b.dark);
    }
  }

  // --- near legs
  const nearBack = legEnd(backX, p.feet[2]);
  pen.ellipse(backX + 0.5, hipY - 1, 8, 9, b.pattern === 'points' ? shade(b.fur, 0.9) : b.fur); // thigh
  pen.line(backX, hipY + 1, nearBack.x, nearBack.y, LEG_W + 0.4, legNear);
  // head position (needed for the raised paw)
  const hx = BX + half + 2.5 + p.stretch * 0.15;
  const hy = by - 9 + p.headDy;
  const nearFront = p.pawUp ? { x: hx + 7, y: hy + 6 } : legEnd(frontX, p.feet[0]);
  pen.line(frontX, hipY, nearFront.x, nearFront.y, LEG_W, legNear);
  if (fill) {
    for (const ft of [farFront, farBack]) pen.ellipse(ft.x + 0.8, ft.y + 0.3, 3.6, 2.2, shade(paw, 0.8));
    for (const ft of [nearBack, nearFront]) pen.ellipse(ft.x + 0.8, ft.y + 0.3, 4, 2.4, paw);
    if (p.pawUp) for (let i = -1; i <= 1; i++) pen.line(nearFront.x + 1.5, nearFront.y + i * 1.3, nearFront.x + 3.4, nearFront.y + i * 1.6 - 0.6, 0.6, 0xffffff);
  }

  // --- white bib under the chin (tuxedo), neck ruff (long fur), head
  if (fill && b.pattern === 'tuxedo') pen.ellipse(hx - 2.5, hy + 7, 7, 8, b.light);
  if (b.longFur) pen.circle(hx - 4, hy + 5, 5.5, b.pattern === 'tabby' ? b.light : b.fur);
  drawHead(pen, b, hx, hy, p.earsBack, p.eyesClosed);
}

/** Head centred at (hx, hy), facing right. Shared by the body drawing and the HUD icon. */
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

  const headColor = b.fur;
  pen.circle(hx, hy, r, headColor);
  if (b.longFur) pen.ellipse(hx - 1, hy + 4, 13, 7, headColor); // fluffy cheeks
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

  // eye
  const ex = hx + 3.4;
  const ey = hy - 1;
  if (eyesClosed) {
    pen.line(ex - 1.6, ey + 0.4, ex + 1.6, ey + 0.4, 0.8, OUTLINE);
  } else {
    pen.ellipse(ex, ey, 3.4, 3.8, b.eye);
    pen.ellipse(ex + 0.4, ey, 1.2, 3, OUTLINE);
    pen.circle(ex - 0.5, ey - 0.9, 0.55, 0xffffff);
  }
  // nose, mouth, whiskers
  pen.tri(hx + 7.2, hy + 1.6, hx + 8.6, hy + 1.6, hx + 7.9, hy + 2.6, b.nose);
  pen.line(hx + 7.9, hy + 2.8, hx + 7.3, hy + 3.8, 0.5, OUTLINE, 0.6);
  const whisker = b.fur < 0x606060 && b.pattern !== 'tuxedo' ? 0x9a92a8 : 0xffffff;
  pen.line(hx + 6, hy + 3, hx + 11.5, hy + 2, 0.45, whisker, 0.8);
  pen.line(hx + 6, hy + 3.6, hx + 11.5, hy + 4.4, 0.45, whisker, 0.8);
}

function draw(g: Phaser.GameObjects.Graphics, fn: (pen: Pen) => void): void {
  const pen = new Pen(g);
  pen.outline = true;
  fn(pen);
  pen.outline = false;
  fn(pen);
}

/** Generates (once) every pose texture of a breed. Cheap to call every time. */
export function ensureCatTextures(scene: Phaser.Scene, breedId: string): void {
  const b = breedById(breedId);
  if (scene.textures.exists(catTextureKey(b.id, 'idle', 0))) return;
  const g = scene.make.graphics({}, false);
  for (const pose of Object.keys(POSE_FRAMES) as PoseName[]) {
    for (let i = 0; i < POSE_FRAMES[pose]; i++) {
      g.clear();
      draw(g, (pen) => drawCatBody(pen, b, poseParams(pose, i)));
      g.generateTexture(catTextureKey(b.id, pose, i), CANVAS_W * RES, CANVAS_H * RES);
    }
  }
  // HUD icon: head only, 14×14 design units.
  g.clear();
  draw(g, (pen) => drawHead(pen, b, 13, 16, false, false));
  g.generateTexture(catHeadKey(b.id), 28 * RES, 26 * RES);
  g.destroy();
}
