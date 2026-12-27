import Phaser from 'phaser';
import { box, intersects, type Box3 } from '../core/aabb';
import { cellDiagonal, DEPTH_DIAGONAL, DEPTH_Z } from '../core/depth';
import { cellTopCorner } from '../core/iso';
import { makeCrumble, stepCrumble, type CrumbleState } from '../core/mechanics';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { pin } from '../render/relayout';

const THICKNESS = 0.25;

/** One cell of cracked planks: shakes when stood on, falls, comes back later (core/mechanics.ts). */
export class Crumble {
  readonly solid: Solid;
  readonly sprite: Phaser.GameObjects.Image;
  readonly state: CrumbleState = makeCrumble();
  private readonly home: { x: number; y: number };
  private time = 0;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    cx: number,
    cy: number,
    readonly z: number,
  ) {
    this.solid = world.addSolid(makeSolid(box(cx, cy, z - THICKNESS, cx + 1, cy + 1, z)));
    this.home = cellTopCorner(cx, cy, z);
    const depth = () => cellDiagonal(cx, cy) * DEPTH_DIAGONAL + (z - THICKNESS) * DEPTH_Z + 2;
    this.sprite = scene.add
      .image(this.home.x, this.home.y, ...tex(scene, TEX.crumble))
      .setOrigin(0.5, 0)
      .setDepth(depth());
    pin(scene, this.sprite, cx + 0.5, cy + 0.5, z, {
      depth,
      moved: (dx, dy) => {
        this.home.x += dx;
        this.home.y += dy;
      },
    });
  }

  /** Returns 'fell' or 'back' when the planks drop or reappear. */
  update(dt: number, stoodOn: boolean, catBox: Box3): 'fell' | 'back' | null {
    this.time += dt;
    const ev = stepCrumble(this.state, dt, stoodOn, intersects(catBox, this.solid.box));
    if (ev === 'fell') {
      this.world.removeSolid(this.solid);
      this.scene.tweens.add({ targets: this.sprite, y: this.home.y + 40, alpha: 0, angle: 8, duration: 450, ease: 'Quad.In' });
    } else if (ev === 'back') {
      this.world.addSolid(this.solid);
      this.scene.tweens.killTweensOf(this.sprite);
      this.sprite.setPosition(this.home.x, this.home.y).setAngle(0).setAlpha(0);
      this.scene.tweens.add({ targets: this.sprite, alpha: 1, duration: 300 });
    }
    return ev;
  }

  /** Something heavy landed on it: gives way at the next step. */
  smash(): void {
    if (this.state.phase === 'gone') return;
    this.state.phase = 'shaking';
    this.state.timer = 0;
  }

  render(): void {
    if (this.state.phase === 'shaking') this.sprite.setX(this.home.x + Math.sin(this.time * 80) * 1.6);
    else if (this.state.phase === 'solid') this.sprite.setX(this.home.x);
  }
}
