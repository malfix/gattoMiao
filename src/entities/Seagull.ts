import Phaser from 'phaser';
import { bossHurts, bossVulnerable, hitBoss, makeBoss, stepBoss, stoneHits, type Boss, type BossSense } from '../core/boss';
import { entityDepth } from '../core/depth';
import { cellTopCorner, worldToScreen } from '../core/iso';
import { GULL_ORIGIN_Y, gullKey, tex } from '../render/outdoorTextures';
import { ENEMY_RES } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { badColor } from '../render/palette';

/** Drawn at ENEMY_RES, shown a bit larger than the other enemies: it is the boss. */
const SCALE = 1.6 / ENEMY_RES;

interface StoneView {
  img: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
}

/** Renders the seagull boss (logic in core/boss.ts): sprite, ground shadow, dive target, falling stones. */
export class Seagull {
  readonly boss: Boss;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly target: Phaser.GameObjects.Image;
  private stoneViews: StoneView[] = [];
  private time = 0;
  /** Night variant: the dive target and stone marks draw above the darkness. */
  private markDepth: number | null = null;

  constructor(
    private scene: Phaser.Scene,
    cx: number,
    cy: number,
    radius: number,
    floorZ: number,
    /** The crow (world 2): dark and a quarter faster. */
    readonly crow = false,
  ) {
    this.boss = makeBoss(cx, cy, radius, floorZ, crow ? 1.25 : 1);
    this.shadow = scene.add.image(0, 0, TEX.shadow).setAlpha(0.3);
    this.target = scene.add.image(0, 0, TEX.guide).setOrigin(0.5, 0).setTintFill(badColor()).setVisible(false);
    this.sprite = scene.add.image(0, 0, ...tex(scene, gullKey(0))).setOrigin(0.5, GULL_ORIGIN_Y).setScale(SCALE);
    if (crow) this.sprite.setTint(0x4a4858);
  }

  /** Keeps the warning marks visible above the night darkness. */
  markOverNight(): void {
    this.markDepth = 1.7e7;
  }

  get vulnerable(): boolean {
    return bossVulnerable(this.boss);
  }

  get defeated(): boolean {
    return this.boss.phase === 'down';
  }

  /** Steps the boss; returns whether the cat got hurt (by the dive or a stone) and if the dive slammed. */
  update(dt: number, cat: { x: number; y: number; z: number }, sense: BossSense): { hurt: boolean; slammed: boolean; aimed: boolean } {
    this.time += dt;
    const b = this.boss;
    const ev = stepBoss(b, dt, sense);
    let hurt = bossHurts(b, cat.x, cat.y, cat.z);
    for (const st of ev.landed) {
      if (stoneHits(st, cat.x, cat.y, cat.z)) hurt = true;
      const p = worldToScreen(st.x, st.y, st.groundZ);
      for (let i = 0; i < 5; i++) {
        const chip = this.scene.add.image(p.x, p.y, TEX.spark).setTint(0x8e8a80).setDepth(entityDepth(st.x, st.y, st.groundZ, 0, 7));
        const a = (i / 5) * Math.PI * 2;
        this.scene.tweens.add({ targets: chip, x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 7 - 6, alpha: 0, duration: 280, onComplete: () => chip.destroy() });
      }
    }
    return { hurt, slammed: ev.slammed, aimed: ev.aimed };
  }

  /** A scratch: true if it landed (the seagull was dazed). */
  hit(): boolean {
    if (!this.vulnerable) return false;
    const down = hitBoss(this.boss);
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => (this.crow ? this.sprite.setTint(0x4a4858) : this.sprite.clearTint()));
    if (down) this.scene.tweens.add({ targets: this.sprite, alpha: 0, angle: 140, y: this.sprite.y + 20, duration: 900, delay: 300 });
    return true;
  }

  render(): void {
    const b = this.boss;
    if (b.phase === 'down' && b.timer === 0) {
      this.shadow.setVisible(false);
      this.target.setVisible(false);
    }
    // Sprite and its shadow on the arena floor.
    const p = worldToScreen(b.x, b.y, b.z);
    const flap = Math.floor(this.time * 7) % 2;
    const frame = b.phase === 'dazed' || b.phase === 'down' ? 2 : b.phase === 'dive' ? 3 : flap;
    const wobble = b.phase === 'dazed' ? Math.sin(this.time * 10) * 4 : 0;
    this.sprite
      .setTexture(...tex(this.scene, gullKey(frame)))
      .setPosition(p.x, p.y)
      .setAngle(wobble)
      .setDepth(b.z > b.floorZ + 1 ? 1.4e7 : entityDepth(b.x, b.y, b.z, 0.45, 5));
    if (b.phase !== 'down') {
      const g = worldToScreen(b.x, b.y, b.floorZ);
      const k = Phaser.Math.Clamp(1 - (b.z - b.floorZ) / 6, 0.35, 1);
      this.shadow.setVisible(true).setPosition(g.x, g.y).setScale(1.6 * k, 1.2 * k).setDepth(entityDepth(b.x, b.y, b.floorZ, 0.45, 1));
    }
    // Dive target: a red tile pulsing while it aims, solid while diving.
    const aiming = b.phase === 'aim' || b.phase === 'dive';
    this.target.setVisible(aiming);
    if (aiming) {
      const tp = cellTopCorner(Math.floor(b.tx), Math.floor(b.ty), b.floorZ);
      this.target.setPosition(tp.x, tp.y).setAlpha(b.phase === 'dive' ? 0.6 : 0.3 + 0.2 * Math.sin(this.time * 18)).setDepth(this.markDepth ?? entityDepth(b.tx, b.ty, b.floorZ, 0.5, 0.5));
    }
    // Stones: falling sprite + a shrinking mark where it will land.
    while (this.stoneViews.length < b.stones.length)
      this.stoneViews.push({
        img: this.scene.add.image(0, 0, ...tex(this.scene, TEX.stone)),
        mark: this.scene.add.image(0, 0, TEX.shadow).setTint(0x400000),
      });
    this.stoneViews.forEach((v, i) => {
      const st = b.stones[i];
      v.img.setVisible(!!st);
      v.mark.setVisible(!!st);
      if (!st) return;
      const zs = st.groundZ + st.t * 7;
      const sp = worldToScreen(st.x, st.y, zs);
      const gp = worldToScreen(st.x, st.y, st.groundZ);
      v.img.setPosition(sp.x, sp.y).setDepth(1.45e7).setAngle(this.time * 300);
      const k = 1 - st.t / 0.9;
      v.mark.setPosition(gp.x, gp.y).setScale(0.6 + k * 0.5).setAlpha(0.25 + k * 0.4).setDepth(this.markDepth ?? entityDepth(st.x, st.y, st.groundZ, 0, 1));
    });
  }
}
