import Phaser from 'phaser';
import { TILE_H, TILE_W, TILE_Z } from '../config';
import { MATERIALS, type Material } from '../level/schema';

/** Base colour per material (top face). Side faces are shaded from it. */
const MATERIAL_COLORS: Record<Material, number> = {
  floor: 0xc9b79c,
  tile: 0xa7c4c2,
  wood: 0xb07a4f,
  carpet: 0xb5566b,
  shelf: 0x8a8fa8,
};

export const blockKey = (m: Material) => `block-${m}`;

function shade(color: number, f: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  return Phaser.Display.Color.GetColor(
    Math.min(255, Math.round(c.red * f)),
    Math.min(255, Math.round(c.green * f)),
    Math.min(255, Math.round(c.blue * f)),
  );
}

/**
 * Draws one unit cube: TILE_W wide, TILE_H + TILE_Z tall.
 * Texture origin for placement is (0.5, 0): the top corner of the top face.
 */
function drawCube(g: Phaser.GameObjects.Graphics, color: number, sideH: number = TILE_Z): void {
  const w = TILE_W;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const top = [new Phaser.Math.Vector2(hw, 0), new Phaser.Math.Vector2(w, hh), new Phaser.Math.Vector2(hw, TILE_H), new Phaser.Math.Vector2(0, hh)];
  const left = [new Phaser.Math.Vector2(0, hh), new Phaser.Math.Vector2(hw, TILE_H), new Phaser.Math.Vector2(hw, TILE_H + sideH), new Phaser.Math.Vector2(0, hh + sideH)];
  const right = [new Phaser.Math.Vector2(hw, TILE_H), new Phaser.Math.Vector2(w, hh), new Phaser.Math.Vector2(w, hh + sideH), new Phaser.Math.Vector2(hw, TILE_H + sideH)];
  const outline = shade(color, 0.45);

  g.fillStyle(color).fillPoints(top, true);
  g.fillStyle(shade(color, 0.78)).fillPoints(left, true);
  g.fillStyle(shade(color, 0.6)).fillPoints(right, true);
  g.lineStyle(1, outline, 0.6);
  g.strokePoints(top, true);
  g.lineBetween(0, hh, 0, hh + sideH);
  g.lineBetween(hw, TILE_H, hw, TILE_H + sideH);
  g.lineBetween(w, hh, w, hh + sideH);
  g.lineBetween(0, hh + sideH, hw, TILE_H + sideH);
  g.lineBetween(hw, TILE_H + sideH, w, hh + sideH);
}

export const TEX = {
  cat: 'cat',
  shadow: 'shadow',
  crate: 'crate',
  fish: 'fish',
  claw: 'claw',
  spark: 'spark',
  bowl: 'bowl',
  bowlActive: 'bowl-active',
  kennelLocked: 'kennel-locked',
  kennelOpen: 'kennel-open',
  catHead: 'cat-head',
  roomba: 'roomba',
  spikes: 'spikes',
  water: 'water',
  slab: 'slab',
} as const;

/** Thickness in px of the moving-platform slab texture (= 0.25 world units). */
export const SLAB_PX = TILE_Z / 4;

/** Robot vacuum seen from 3/4, 44x26, bottom centre at (22, 26). */
function drawRoomba(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x2c2c34).fillEllipse(22, 16, 44, 20);
  g.fillRect(0, 10, 44, 6);
  g.fillStyle(0x50505e).fillEllipse(22, 10, 44, 20);
  g.fillStyle(0x6c6c7e).fillEllipse(22, 9, 26, 10);
  g.fillStyle(0xff4d4d).fillCircle(22, 9, 3); // angry eye
  g.fillStyle(0x9ad0ff).fillRect(30, 13, 8, 2);
}

/** Spikes on an iso tile top, TILE_W x (TILE_H + 14). Origin (0.5, 0) = tile top corner shifted 14px up. */
function drawSpikes(g: Phaser.GameObjects.Graphics): void {
  const o = 14;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  g.fillStyle(0x55555f, 1).fillPoints(
    [new Phaser.Math.Vector2(hw, o), new Phaser.Math.Vector2(TILE_W, hh + o), new Phaser.Math.Vector2(hw, TILE_H + o), new Phaser.Math.Vector2(0, hh + o)],
    true,
  );
  // 3x3 grid of spikes on the diamond, back to front.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const u = (i + 0.5) / 3;
      const v = (j + 0.5) / 3;
      const bx = (u - v) * hw + hw;
      const by = (u + v) * hh + o;
      g.fillStyle(0xd8d8e0).fillTriangle(bx - 5, by, bx + 5, by, bx, by - 14);
      g.fillStyle(0x9a9aa8).fillTriangle(bx, by, bx + 5, by, bx, by - 14);
    }
}

function diamond(g: Phaser.GameObjects.Graphics, color: number, alpha: number, inset = 0): void {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const k = 1 - inset;
  g.fillStyle(color, alpha).fillPoints(
    [
      new Phaser.Math.Vector2(hw, hh - hh * k),
      new Phaser.Math.Vector2(hw + hw * k, hh),
      new Phaser.Math.Vector2(hw, hh + hh * k),
      new Phaser.Math.Vector2(hw - hw * k, hh),
    ],
    true,
  );
}

/** Food bowl (checkpoint), 30x16, bottom centre at (15, 16). */
function drawBowl(g: Phaser.GameObjects.Graphics, rim: number, food: number): void {
  g.fillStyle(rim).fillEllipse(15, 10, 28, 12);
  g.fillRect(4, 8, 22, 5);
  g.fillEllipse(15, 13, 22, 6);
  g.fillStyle(food).fillEllipse(15, 7, 20, 6);
}

/** Dog-house style kennel (exit), 56x58, bottom centre at (28, 58). */
function drawKennel(g: Phaser.GameObjects.Graphics, open: boolean): void {
  g.fillStyle(0x6d8fd6).fillRect(6, 24, 44, 32);
  g.fillStyle(0x4a68a8).fillRect(6, 52, 44, 6);
  g.fillStyle(0xd65a5a).fillTriangle(0, 26, 28, 2, 56, 26);
  g.fillStyle(0xa83c3c).fillRect(0, 24, 56, 5);
  // arched doorway
  const door = open ? 0x1d1a24 : 0x8a6d4a;
  g.fillStyle(door).fillRect(17, 38, 22, 20);
  g.fillCircle(28, 38, 11);
  if (open) {
    g.fillStyle(0xffe27a).fillCircle(28, 14, 4); // lit star
  } else {
    g.lineStyle(2, 0x5b4530);
    g.lineBetween(22, 30, 22, 58);
    g.lineBetween(28, 27, 28, 58);
    g.lineBetween(34, 30, 34, 58);
    g.fillStyle(0xf0c040).fillRect(24, 42, 8, 7); // padlock
    g.lineStyle(2, 0xf0c040).strokeCircle(28, 41, 3);
  }
}

/** HUD life icon, 24x22. */
function drawCatHead(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0xf0a040).fillCircle(12, 13, 9);
  g.fillTriangle(3, 9, 5, 0, 11, 5);
  g.fillTriangle(13, 5, 19, 0, 21, 9);
  g.fillStyle(0x1d1a24).fillCircle(8.5, 12, 1.6).fillCircle(15.5, 12, 1.6);
  g.fillStyle(0xe05a7a).fillCircle(12, 16, 1.4);
}

/** Small fish, 26x14, centred. */
function drawFish(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x4fc3f7).fillEllipse(11, 7, 18, 10);
  g.fillTriangle(18, 7, 26, 1, 26, 13);
  g.fillStyle(0xffffff).fillCircle(6, 6, 2);
  g.fillStyle(0x1d1a24).fillCircle(6, 6, 1);
  g.lineStyle(1, 0x1e88c8).strokeEllipse(11, 7, 18, 10);
}

/** Three claw slashes, 28x28. */
function drawClaw(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, 0xffffff, 1);
  for (let i = 0; i < 3; i++) g.lineBetween(4 + i * 8, 4, 10 + i * 8, 24);
}

/** Side-view cat facing right, 40x34, feet at bottom centre. */
function drawCat(g: Phaser.GameObjects.Graphics): void {
  const fur = 0xf0a040;
  const dark = 0xb86a20;
  // tail
  g.lineStyle(5, dark).beginPath();
  g.moveTo(9, 22);
  g.lineTo(4, 14);
  g.lineTo(6, 6);
  g.strokePath();
  // legs
  g.fillStyle(dark);
  g.fillRect(11, 26, 4, 8);
  g.fillRect(25, 26, 4, 8);
  // body
  g.fillStyle(fur).fillEllipse(19, 22, 24, 13);
  // head + ears
  g.fillCircle(30, 13, 8);
  g.fillTriangle(24, 9, 26, 1, 30, 7);
  g.fillTriangle(31, 7, 35, 1, 37, 10);
  // stripes
  g.lineStyle(2, dark);
  g.lineBetween(15, 16, 13, 22);
  g.lineBetween(20, 16, 19, 22);
  // eye + nose
  g.fillStyle(0x1d1a24).fillCircle(33, 12, 1.6);
  g.fillStyle(0xe05a7a).fillCircle(37.5, 15, 1.3);
}

/** Generates every placeholder texture. Call once in BootScene. */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  const g = scene.make.graphics({}, false);
  for (const m of MATERIALS) {
    g.clear();
    drawCube(g, MATERIAL_COLORS[m]);
    g.generateTexture(blockKey(m), TILE_W, TILE_H + TILE_Z);
  }

  g.clear();
  drawCat(g);
  g.generateTexture(TEX.cat, 40, 34);

  g.clear();
  g.fillStyle(0x000000, 1).fillEllipse(16, 8, 32, 16);
  g.generateTexture(TEX.shadow, 32, 16);

  g.clear();
  drawCube(g, 0xd9a05b);
  g.lineStyle(2, 0x8a5a2b, 0.9);
  // plank lines on the two side faces
  g.lineBetween(4, TILE_H / 2 + TILE_Z / 2 + 2, TILE_W / 2 - 2, TILE_H + TILE_Z / 2);
  g.lineBetween(TILE_W / 2 + 2, TILE_H + TILE_Z / 2, TILE_W - 4, TILE_H / 2 + TILE_Z / 2 + 2);
  g.generateTexture(TEX.crate, TILE_W, TILE_H + TILE_Z);

  g.clear();
  drawFish(g);
  g.generateTexture(TEX.fish, 26, 14);

  g.clear();
  drawClaw(g);
  g.generateTexture(TEX.claw, 28, 28);

  g.clear();
  g.fillStyle(0xffffff).fillRect(0, 0, 6, 6);
  g.generateTexture(TEX.spark, 6, 6);

  g.clear();
  drawBowl(g, 0x9a9aa8, 0x7a6a5a);
  g.generateTexture(TEX.bowl, 30, 16);
  g.clear();
  drawBowl(g, 0x5ac46a, 0xe8b060);
  g.generateTexture(TEX.bowlActive, 30, 16);

  g.clear();
  drawKennel(g, false);
  g.generateTexture(TEX.kennelLocked, 56, 58);
  g.clear();
  drawKennel(g, true);
  g.generateTexture(TEX.kennelOpen, 56, 58);

  g.clear();
  drawCatHead(g);
  g.generateTexture(TEX.catHead, 24, 22);

  g.clear();
  drawRoomba(g);
  g.generateTexture(TEX.roomba, 44, 26);

  g.clear();
  drawSpikes(g);
  g.generateTexture(TEX.spikes, TILE_W, TILE_H + 14);

  g.clear();
  diamond(g, 0x3a8fd8, 0.85);
  diamond(g, 0x7cc4ff, 0.6, 0.35);
  g.generateTexture(TEX.water, TILE_W, TILE_H);

  g.clear();
  drawCube(g, 0xe0c068, SLAB_PX);
  g.generateTexture(TEX.slab, TILE_W, TILE_H + SLAB_PX);

  g.destroy();
}
