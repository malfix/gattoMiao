import Phaser from 'phaser';
import { mixN as mix, OUTLINE, Pen, penSprite, shadeN as shade } from './canvasKit';
import { DPR } from './hidpi';
import { THEME } from './cartoon/theme';
import { DRAWN } from './style';
import { breedById, type Breed } from '../core/breeds';
import { parseSkin } from '../core/accessories';
import { CAT_VIEWS, POSE_FRAMES, type CatViewName, type PoseName } from '../core/catPose';

/**
 * Procedural cat drawings: one texture per breed × pose × frame, generated on demand on a Canvas 2D
 * (outline pass + fill pass with a soft top-down light, see canvasKit.penSprite).
 *
 * Drawings are designed on a CANVAS_W × CANVAS_H grid ("design units"), side view facing right,
 * feet on GROUND_Y, and rasterised at RES px per unit so they stay crisp when the game canvas is
 * scaled up. Sprites using them must be scaled by `1 / RES` (see CAT_DISPLAY_SCALE).
 */
/** Texture px per design unit: 2 (sprites are shown at half scale), doubled again on HiDPI screens. */
export const RES = 2 * DPR;
export const CANVAS_W = 64;
export const CANVAS_H = DRAWN ? 58 : 44; // the big cartoon head needs headroom
/** Feet line in design units: textures are placed with origin (0.5, GROUND_Y / CANVAS_H). */
const GROUND_Y = CANVAS_H - 1;
export const CAT_ORIGIN_Y = GROUND_Y / CANVAS_H;
export const CAT_DISPLAY_SCALE = 1 / RES;
/** The cartoon cat is drawn larger in the level; its collision box is the same. */
export const CAT_LEVEL_SCALE = DRAWN ? 1.35 : 1;
/** Cartoon proportions: head this much larger, growing up from the neck. */
const HEAD_K = DRAWN ? 1.38 : 1;

export const catTextureKey = (breedId: string, pose: PoseName, frame = 0, view: CatViewName = 'side') =>
  `cat-${breedId}-${view}-${pose}-${frame}`;
export const catHeadKey = (breedId: string) => `cat-head-${breedId}`;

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
    case 'sit':
      // Haunches down, hind paws under the body, front legs straight, head up; the tail swishes.
      return { ...REST, feet: [f(-1, 0), f(-1, 0), f(5, 0), f(5, 0)], bodyDy: 2.5, stretch: -4, tailAngle: frame ? -0.5 : -0.75, tailCurl: frame ? 1.6 : 1.9, headDy: -1.2 };
    case 'climb':
      // Pulling up onto a ledge: front paws up and forward on the edge, hind legs pushing below.
      return { ...REST, feet: [f(5, -9), f(4, -8), f(-2, 1), f(-1, 1)], bodyDy: -3, stretch: 1, tailAngle: 1.3, tailCurl: 0.4, headDy: -2.5, earsBack: true };
    case 'sleep':
      // Loaf: legs tucked away, head down, eyes shut; slow breathing.
      return { ...REST, feet: [f(1, -3), f(1, -3), f(-1, -3), f(-1, -3)], bodyDy: frame ? 3.6 : 4, stretch: -2, tailAngle: -1, tailCurl: 2.2, headDy: 3.5, eyesClosed: true, earsBack: true };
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

/** Draws a head (and what it wears) at the style's size, resting on the same neck. */
function bigHead(pen: Pen, hx: number, hy: number, fn: () => void): void {
  if (HEAD_K === 1) fn();
  else pen.scaled(hx, hy + 7, HEAD_K, fn);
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
  const hr = b.ears === 'folded' ? 8.4 : 7.8;
  bigHead(pen, hx, hy, () => {
    if (head === 'side') {
      drawHead(pen, b, hx, hy, p.earsBack, p.eyesClosed);
      drawAccessory(pen, 'side', hx, hy, hr);
    } else if (head === 'front34') {
      drawFaceHead(pen, b, hx, hy, p.earsBack, p.eyesClosed, 0.6);
      drawAccessory(pen, 'face', hx, hy, hr + 0.2, 0.6);
    } else {
      drawBackHead(pen, b, hx - 1, hy, p.earsBack, -0.5);
      drawAccessory(pen, 'back', hx - 1, hy, hr + 0.2, -0.5);
    }
  });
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
  bigHead(pen, CX, hy, () => {
    drawFaceHead(pen, b, CX, hy, p.earsBack, p.eyesClosed, 0);
    drawAccessory(pen, 'face', CX, hy, b.ears === 'folded' ? 8.6 : 8);
  });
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

  bigHead(pen, CX, hy, () => {
    drawBackHead(pen, b, CX, hy, p.earsBack, 0);
    drawAccessory(pen, 'back', CX, hy, b.ears === 'folded' ? 8.6 : 8);
  });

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
  if (DRAWN && THEME.shade === 'soft') {
    // Dark, shiny eyes with a touch of the breed's colour, and a blush under them.
    pen.ellipse(ex, ey, 3.9, 4.9, OUTLINE);
    pen.ellipse(ex, ey + 1.1, 2.6, 2, b.eye, 0.75);
    pen.circle(ex - 0.6, ey - 1.1, 0.95, 0xffffff);
    pen.ellipse(ex, ey + 3.9, 3, 1.5, 0xff5a7e, 0.4);
    return;
  }
  if (DRAWN && THEME.shade === 'dots') {
    // White eyes with a big black pupil.
    pen.ellipse(ex, ey, 4.9, 5.9, OUTLINE);
    pen.ellipse(ex, ey, 3.7, 4.7, 0xffffff);
    pen.ellipse(ex + look, ey + 0.3, 2.3, 3.2, OUTLINE);
    pen.circle(ex - 0.4, ey - 0.8, 0.7, 0xffffff);
    return;
  }
  if (DRAWN) {
    // Large round eyes: dark rim, coloured iris, wide pupil and a big glint.
    pen.ellipse(ex, ey, 4.7, 5.7, OUTLINE);
    pen.ellipse(ex, ey, 3.7, 4.7, b.eye);
    pen.ellipse(ex + look, ey + 0.2, 2.3, 3.6, OUTLINE);
    pen.circle(ex - 0.6, ey - 1.2, 0.85, 0xffffff);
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

/** Accessory being drawn into the textures currently generated (set by ensureCatTextures / ensureCatHead). */
let wearing = 'none';

type HeadKind = 'side' | 'face' | 'back';

/**
 * The accessory on a head of radius r centred at (hx, hy). Side heads face right; `turn` shifts
 * face/back heads for 3/4 views. Drawn in both pen passes, so it gets the outline too.
 */
function drawAccessory(pen: Pen, kind: HeadKind, hx: number, hy: number, r: number, turn = 0): void {
  const fill = !pen.outline;
  const neckX = kind === 'side' ? hx - 3 : hx + turn * 1.5;
  switch (wearing) {
    case 'collare': {
      pen.ellipse(neckX, hy + r - 1, kind === 'side' ? 8 : 11, 3, 0xd8342a);
      if (kind !== 'back') pen.circle(kind === 'side' ? hx - 0.5 : hx + turn * 2.5, hy + r + 1.2, 1.7, 0xffd24a);
      if (fill && kind !== 'back') pen.circle(kind === 'side' ? hx - 1 : hx + turn * 2.5 - 0.5, hy + r + 0.7, 0.5, 0xffffff);
      return;
    }
    case 'bandana': {
      const cx = kind === 'side' ? hx - 2 : hx + turn * 2;
      pen.ellipse(neckX, hy + r - 1.2, kind === 'side' ? 9 : 12, 3.4, 0x3a8ad8);
      if (kind !== 'back') {
        pen.tri(cx - 4.5, hy + r - 1.5, cx + 4.5, hy + r - 1.5, cx + (kind === 'side' ? -1 : 0), hy + r + 4.5, 0x3a8ad8);
        if (fill) for (const [dx, dy] of [[-2, 0], [1.5, 0.4], [0, 2.4]] as const) pen.circle(cx + dx, hy + r + dy, 0.55, 0xffffff);
      }
      return;
    }
    case 'fiocco': {
      const bx = kind === 'side' ? hx - 3 : kind === 'face' ? hx - 4.5 + turn * 2 : hx + 4.5 + turn * 2;
      const by = hy - r + 1.5;
      pen.tri(bx, by, bx - 4.2, by - 2.6, bx - 3.8, by + 2.4, 0xf07ab0);
      pen.tri(bx, by, bx + 4.2, by - 2.6, bx + 3.8, by + 2.4, 0xf07ab0);
      pen.circle(bx, by, 1.5, 0xd8508a);
      return;
    }
    case 'fiore': {
      const fx = kind === 'side' ? hx - 4 : kind === 'face' ? hx - 5 + turn * 2 : hx + 5 + turn * 2;
      const fy = hy - r + 2.5;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        pen.circle(fx + Math.cos(a) * 1.9, fy + Math.sin(a) * 1.9, 1.5, 0xfff4f8);
      }
      pen.circle(fx, fy, 1.2, 0xffd24a);
      return;
    }
    case 'cilindro': {
      const tx = kind === 'side' ? hx - 0.5 : hx + turn * 1.5;
      const top = hy - r - 1;
      pen.ellipse(tx, top + 0.6, 13, 3.4, 0x22202a);
      pen.line(tx, top, tx, top - 6.5, 7.4, 0x22202a);
      if (fill) pen.line(tx - 3.6, top - 1.6, tx + 3.6, top - 1.6, 1.6, 0xd8342a);
      pen.ellipse(tx, top - 6.6, 7.4, 2.2, 0x2e2b36);
      return;
    }
    case 'corona': {
      const tx = kind === 'side' ? hx - 0.5 : hx + turn * 1.5;
      const base = hy - r + 0.5;
      pen.line(tx - 4.5, base, tx + 4.5, base, 2.4, 0xf2c230);
      for (const dx of [-4, 0, 4]) pen.tri(tx + dx - 1.8, base - 0.8, tx + dx + 1.8, base - 0.8, tx + dx, base - 5, 0xf2c230);
      if (fill) for (const dx of [-4, 0, 4]) pen.circle(tx + dx, base - 0.2, 0.7, dx === 0 ? 0xd8342a : 0x4fb8ff);
      return;
    }
  }
}

function drawView(pen: Pen, b: Breed, view: CatViewName, p: PoseParams): void {
  if (view === 'front') drawFront(pen, b, p);
  else if (view === 'back') drawBack(pen, b, p);
  else drawSideBody(pen, b, p, view);
}

/** Generates (once) the HUD head icon of a breed. */
export function ensureCatHead(scene: Phaser.Scene, skin: string): void {
  const { breedId, accessoryId } = parseSkin(skin);
  const b = breedById(breedId);
  if (scene.textures.exists(catHeadKey(skin))) return;
  wearing = accessoryId;
  // Head icon: room above for hats.
  scene.textures.addCanvas(catHeadKey(skin), penSprite(28, 30, RES, (pen) => {
    drawHead(pen, b, 13, 20, false, false);
    drawAccessory(pen, 'side', 13, 20, b.ears === 'folded' ? 8.4 : 7.8);
  }, 4, 28));
  wearing = 'none';
}

/** Generates (once) every view × pose texture of a breed, plus its head icon. Cheap to call again. */
export function ensureCatTextures(scene: Phaser.Scene, skin: string): void {
  const { breedId, accessoryId } = parseSkin(skin);
  const b = breedById(breedId);
  ensureCatHead(scene, skin);
  if (scene.textures.exists(catTextureKey(skin, 'idle', 0, 'back'))) return;
  wearing = accessoryId;
  for (const view of CAT_VIEWS)
    for (const pose of Object.keys(POSE_FRAMES) as PoseName[])
      for (let i = 0; i < POSE_FRAMES[pose]; i++) {
        const key = catTextureKey(skin, pose, i, view);
        if (scene.textures.exists(key)) continue;
        // Soft light from above (canvasKit.penSprite) over the head-to-feet span.
        scene.textures.addCanvas(key, penSprite(CANVAS_W, CANVAS_H, RES, (pen) => drawView(pen, b, view, poseParams(pose, i)), 8, GROUND_Y));
      }
  wearing = 'none';
}

/** Generates (once) only some poses of a skin, in every view: enough for a cat that stays put. */
export function ensureCatPoses(scene: Phaser.Scene, skin: string, poses: readonly PoseName[], views: readonly CatViewName[] = CAT_VIEWS): void {
  const { breedId, accessoryId } = parseSkin(skin);
  const b = breedById(breedId);
  wearing = accessoryId;
  for (const view of views)
    for (const pose of poses)
      for (let i = 0; i < POSE_FRAMES[pose]; i++) {
        const key = catTextureKey(skin, pose, i, view);
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, penSprite(CANVAS_W, CANVAS_H, RES, (pen) => drawView(pen, b, view, poseParams(pose, i)), 8, GROUND_Y));
      }
  wearing = 'none';
}
