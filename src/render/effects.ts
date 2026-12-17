import Phaser from 'phaser';
import type { Box3 } from '../core/aabb';
import { worldToScreen } from '../core/iso';
import { TEX } from './placeholders';

/** Brief claw-slash mark over a scratch hitbox. */
export function scratchFx(scene: Phaser.Scene, hb: Box3, depth: number, flip: boolean): void {
  const p = worldToScreen((hb.minX + hb.maxX) / 2, (hb.minY + hb.maxY) / 2, hb.minZ + 0.35);
  const claw = scene.add.image(p.x, p.y, TEX.claw).setDepth(depth).setFlipX(flip).setScale(0.6).setAlpha(0.95);
  scene.tweens.add({ targets: claw, scale: 1.1, alpha: 0, duration: 160, onComplete: () => claw.destroy() });
}

/** Fading copy of a sprite, used as a dash trail. */
export function afterimage(scene: Phaser.Scene, src: Phaser.GameObjects.Image): void {
  const ghost = scene.add
    .image(src.x, src.y, src.texture.key)
    .setOrigin(src.originX, src.originY)
    .setFlipX(src.flipX)
    .setScale(src.scaleX, src.scaleY)
    .setDepth(src.depth - 0.5)
    .setTintFill(0x9fdcff)
    .setAlpha(0.45);
  scene.tweens.add({ targets: ghost, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
}

/**
 * Dust puffs spreading on the ground plane around a world point.
 * `strength` 0..1 scales count, spread and size (light step → hard landing).
 */
export function dust(scene: Phaser.Scene, x: number, y: number, z: number, depth: number, strength = 1, tint = 0xe8dcc8): void {
  const n = Math.round(3 + strength * 5);
  const spread = 0.25 + strength * 0.45;
  const start = worldToScreen(x, y, z);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    const end = worldToScreen(x + Math.cos(a) * spread, y + Math.sin(a) * spread, z + 0.1 + Math.random() * 0.15);
    const puff = scene.add
      .image(start.x, start.y - 2, TEX.puff)
      .setTint(tint)
      .setDepth(depth)
      .setScale(0.4 + strength * 0.4)
      .setAlpha(0.8);
    scene.tweens.add({
      targets: puff,
      x: end.x,
      y: end.y - 2,
      scale: 0.9 + strength * 0.7,
      alpha: 0,
      duration: 260 + strength * 200 + Math.random() * 80,
      ease: 'Quad.Out',
      onComplete: () => puff.destroy(),
    });
  }
}

/** Expanding flat ring under the cat (double jump). */
export function ring(scene: Phaser.Scene, x: number, y: number, z: number, depth: number): void {
  const p = worldToScreen(x, y, z);
  const r = scene.add.image(p.x, p.y, TEX.ring).setDepth(depth).setScale(0.3).setAlpha(0.9);
  scene.tweens.add({ targets: r, scale: 1.1, alpha: 0, duration: 260, ease: 'Quad.Out', onComplete: () => r.destroy() });
}

/** Burst of small sparks from a screen point (pickups, checkpoints, kills). */
export function sparkle(scene: Phaser.Scene, sx: number, sy: number, depth: number, color: number, count = 10, radius = 28): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const d = radius * (0.6 + Math.random() * 0.5);
    const s = scene.add
      .image(sx, sy, TEX.spark)
      .setTint(color)
      .setDepth(depth)
      .setScale(0.5 + Math.random() * 0.5)
      .setAngle(45);
    scene.tweens.add({
      targets: s,
      x: sx + Math.cos(a) * d,
      y: sy + Math.sin(a) * d * 0.7 - 8,
      scale: 0,
      duration: 380 + Math.random() * 160,
      ease: 'Cubic.Out',
      onComplete: () => s.destroy(),
    });
  }
}

const SPRAY = 0xe6f8ff;

/**
 * Water thrown up from a world point on the surface: droplets fly out in arcs and fall back.
 * `strength` 0..1: a paddle flick → the big splash of a fall.
 */
export function splash(scene: Phaser.Scene, x: number, y: number, z: number, depth: number, strength = 1): void {
  const n = Math.round(3 + strength * 11);
  const p = worldToScreen(x, y, z);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    // Spread on the ground plane (iso: half as much vertically), height of the arc on screen.
    const reach = (8 + Math.random() * 22) * (0.4 + strength * 0.8);
    const dx = Math.cos(a) * reach;
    const dy = Math.sin(a) * reach * 0.5;
    const h = (10 + Math.random() * 24) * (0.4 + strength * 0.8);
    const drop = scene.add
      .image(p.x, p.y, TEX.puff)
      .setTint(SPRAY)
      .setDepth(depth + (dy > 0 ? 0.5 : -0.5))
      .setScale(0.26 + Math.random() * 0.24 * (0.5 + strength))
      .setAlpha(1);
    const k = { t: 0 };
    scene.tweens.add({
      targets: k,
      t: 1,
      duration: 380 + Math.random() * 260,
      onUpdate: () => drop.setPosition(p.x + dx * k.t, p.y + dy * k.t - h * 4 * k.t * (1 - k.t)).setAlpha(1 - k.t * k.t * k.t),
      onComplete: () => drop.destroy(),
    });
  }
  // White crown of foam at the impact.
  if (strength > 0.5)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const f = scene.add.image(p.x, p.y, TEX.puff).setTint(0xffffff).setDepth(depth + 0.4).setScale(0.5).setAlpha(0.9);
      scene.tweens.add({ targets: f, x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 6 - 10, scale: 1.1, alpha: 0, duration: 340, ease: 'Quad.Out', onComplete: () => f.destroy() });
    }
}

/** A ring spreading on the water surface. */
export function ripple(scene: Phaser.Scene, x: number, y: number, z: number, depth: number, size = 1): void {
  const p = worldToScreen(x, y, z);
  const r = scene.add.image(p.x, p.y, TEX.ring).setTint(0xffffff).setDepth(depth).setScale(0.25 * size).setAlpha(0.7);
  scene.tweens.add({ targets: r, scale: 1.3 * size, alpha: 0, duration: 650 + 250 * size, ease: 'Sine.Out', onComplete: () => r.destroy() });
}

/** Air bubbles rising and popping at the surface. */
export function bubbles(scene: Phaser.Scene, x: number, y: number, z: number, depth: number, count = 3): void {
  const p = worldToScreen(x, y, z);
  for (let i = 0; i < count; i++) {
    const b = scene.add
      .image(p.x + (Math.random() - 0.5) * 18, p.y + Math.random() * 4, TEX.puff)
      .setTint(0xdff4ff)
      .setDepth(depth + 0.5)
      .setScale(0.15 + Math.random() * 0.12)
      .setAlpha(0.85);
    scene.tweens.add({ targets: b, y: b.y - 6 - Math.random() * 10, scale: b.scale * 1.5, alpha: 0, duration: 380 + Math.random() * 300, delay: Math.random() * 200, ease: 'Sine.Out', onComplete: () => b.destroy() });
  }
}
