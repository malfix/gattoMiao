import Phaser from 'phaser';
import type { Breed } from '../core/breeds';
import { viewFor } from '../core/catPose';
import { entityDepth } from '../core/depth';
import { ghostAt, type Ghost } from '../core/ghost';
import { worldToScreen } from '../core/iso';
import { CAT_DISPLAY_SCALE, CAT_LEVEL_SCALE, CAT_ORIGIN_Y, catTextureKey } from '../render/catArt';

const ALPHA = 0.5;
const TINT = 0xd8f0ff;
/** Ground distance per run frame (as the real cat, roughly). */
const STRIDE = 0.22;

/** See-through cat replaying the best run of this level, synced to the level play time. */
export class GhostView {
  private readonly sprite: Phaser.GameObjects.Image;
  private last: { x: number; y: number; z: number } | null = null;
  private walked = 0;
  private fx = 1;
  private fy = 0;
  private label?: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private ghost: Ghost,
    breed: Breed,
    private skin: string = breed.id,
    tint: number = TINT,
    /** Name shown over a friend's ghost. */
    label?: string,
  ) {
    this.sprite = scene.add
      .image(0, 0, catTextureKey(skin, 'idle'))
      .setOrigin(0.5, CAT_ORIGIN_Y)
      .setScale(CAT_DISPLAY_SCALE * CAT_LEVEL_SCALE * breed.size)
      .setAlpha(ALPHA)
      .setTintFill(tint)
      .setVisible(false);
    if (label)
      this.label = scene.add
        .text(0, 0, label, { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', stroke: '#1d1a24', strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setResolution(2)
        .setVisible(false);
  }

  /** t = level play time (s). */
  update(t: number): void {
    const p = ghostAt(this.ghost, t);
    if (!p) return;
    const prev = this.last ?? p;
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    const dz = p.z - prev.z;
    const d = Math.hypot(dx, dy);
    if (d > 1e-4) {
      this.fx = dx / d;
      this.fy = dy / d;
    }
    this.walked += d;
    this.last = p;
    const { view, flip } = viewFor(this.fx, this.fy);
    const airborne = Math.abs(dz) > 1e-3;
    const pose = airborne ? (dz > 0 ? 'jump' : 'fall') : d > 1e-3 ? 'run' : 'idle';
    const frame = pose === 'run' ? Math.floor(this.walked / STRIDE) % 4 : 0;
    const s = worldToScreen(p.x, p.y, p.z);
    this.sprite
      .setVisible(true)
      .setTexture(catTextureKey(this.skin, pose, frame, view))
      .setFlipX(flip)
      .setPosition(s.x, s.y)
      .setDepth(entityDepth(p.x, p.y, p.z, 0.22, 5.5))
      .setAlpha(p.done ? ALPHA * 0.5 : ALPHA);
    this.label?.setVisible(true).setPosition(s.x, s.y - 30).setDepth(this.sprite.depth + 1).setAlpha(p.done ? 0.5 : 0.9);
  }

  destroy(): void {
    this.label?.destroy();
    this.sprite.destroy();
  }
}
