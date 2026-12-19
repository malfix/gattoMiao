import Phaser from 'phaser';
import { bossHurts, bossVulnerable, hitBoss, makeBoss, stepBoss, stoneHits, type Boss, type BossSense } from '../core/boss';
import { entityDepth } from '../core/depth';
import { cellTopCorner, worldToScreen } from '../core/iso';
import { GULL_BODY_ORIGIN, GULL_ORIGIN_Y, gullKey, tex } from '../render/outdoorTextures';
import type { BossKind } from '../level/schema';
import { ENEMY_RES } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { badColor } from '../render/palette';
import { GULL_DAZED, GULL_DIVE, GULL_FLAP_FRAMES, GULL_FLARE, GULL_GLIDE, GULL_W } from '../render/gullArt';

/** Drawn at ENEMY_RES, shown a bit larger than the other enemies: it is the boss. */
const SCALE = 1.6 / ENEMY_RES;
/** Screen px per design px of the gull art. */
const PX = SCALE * ENEMY_RES;
/** In flight the body centre sits this many design px above the boss position. */
const FLY_LIFT = 10;
/** Head of the standing frames relative to the feet (design px, facing right): the dazed stars circle it. */
const HEAD: readonly [number, number] = [39 - GULL_W / 2, -26];

/** Wingbeats: frames per second while cruising, hovering (aim) and taking off. */
const FLAP_FPS = 12;
const HOVER_FPS = 16;
const TAKEOFF_FPS = 18;
/** Circling: a burst of wingbeats, then a glide, on this cycle (s). */
const FLAP_CYCLE = 2.6;
const FLAP_BURST = 1;
/** Seconds of the flare pose at the start of an aim (braking) and of a take-off. */
const FLARE_TIME = 0.22;

const STAR_KEY = 'boss-star';

/** A small five-point yellow star with a dark rim (dazed bird), generated once. */
function starTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(STAR_KEY)) return STAR_KEY;
  const g = scene.make.graphics({}, false);
  const pts = (r: number, k: number) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * k : r;
      return new Phaser.Math.Vector2(7 + Math.cos(a) * rr, 7 + Math.sin(a) * rr);
    });
  g.fillStyle(0x6a4a10, 1).fillPoints(pts(7, 0.5), true);
  g.fillStyle(0xffd84a, 1).fillPoints(pts(5.6, 0.48), true);
  g.fillStyle(0xfff4b8, 1).fillCircle(6, 6, 1.4);
  g.generateTexture(STAR_KEY, 14, 14);
  g.destroy();
  return STAR_KEY;
}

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
  private readonly stars: Phaser.GameObjects.Image[];
  private stoneViews: StoneView[] = [];
  private time = 0;
  /** Night variant: the dive target and stone marks draw above the darkness. */
  private markDepth: number | null = null;
  // Render state: screen motion, facing (1 right, -1 left), smoothed tilt, time in the current phase.
  private last: { x: number; y: number; t: number } | null = null;
  private facing = 1;
  private tilt = 0;
  private phase = '';
  private phaseT = 0;
  private downT = 0;

  constructor(
    private scene: Phaser.Scene,
    cx: number,
    cy: number,
    radius: number,
    floorZ: number,
    /** Gull (world 1), crow (worlds 2-3: a quarter faster), owl (world 4: 30% faster). */
    readonly kind: BossKind = 'gabbiano',
  ) {
    this.boss = makeBoss(cx, cy, radius, floorZ, kind === 'gufo' ? 1.3 : kind === 'corvo' ? 1.25 : 1);
    this.shadow = scene.add.image(0, 0, TEX.shadow).setAlpha(0.3);
    this.target = scene.add.image(0, 0, TEX.guide).setOrigin(0.5, 0).setTintFill(badColor()).setVisible(false);
    this.sprite = scene.add.image(0, 0, ...tex(scene, gullKey(GULL_GLIDE, kind))).setScale(SCALE);
    this.stars = [0, 1, 2].map(() => scene.add.image(0, 0, starTexture(scene)).setVisible(false));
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
    if (ev.slammed) this.slamDust();
    return { hurt, slammed: ev.slammed, aimed: ev.aimed };
  }

  /** A scratch: true if it landed (the seagull was dazed). */
  hit(): boolean {
    if (!this.vulnerable) return false;
    hitBoss(this.boss);
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => this.sprite.clearTint());
    this.feathers(9, 26);
    return true;
  }

  render(): void {
    const b = this.boss;
    const dt = this.last ? Math.max(1e-4, this.time - this.last.t) : 1 / 60;
    if (b.phase !== this.phase) {
      this.phase = b.phase;
      this.phaseT = 0;
    } else this.phaseT += this.last ? this.time - this.last.t : 0;

    const p = worldToScreen(b.x, b.y, b.z);
    const vx = this.last && this.time > this.last.t ? (p.x - this.last.x) / dt : 0;
    const vy = this.last && this.time > this.last.t ? (p.y - this.last.y) / dt : 0;
    if (!this.last || this.time > this.last.t) this.last = { x: p.x, y: p.y, t: this.time };

    // Facing: towards the target while aiming and diving, else the way it moves (with some hysteresis).
    if (b.phase === 'aim' || b.phase === 'dive') {
      const tp = worldToScreen(b.tx, b.ty, b.floorZ);
      if (Math.abs(tp.x - p.x) > 4) this.facing = tp.x > p.x ? 1 : -1;
    } else if ((b.phase === 'circle' || b.phase === 'rise') && Math.abs(vx) > 25) this.facing = vx > 0 ? 1 : -1;

    // Frame and target tilt (degrees, positive = nose down when facing right).
    let frame: number;
    let tilt = 0;
    const flap = (fps: number) => Math.floor(this.time * fps) % GULL_FLAP_FRAMES;
    switch (b.phase) {
      case 'circle': {
        const cyc = (this.time % FLAP_CYCLE) < FLAP_BURST;
        frame = cyc || vy < -40 ? flap(FLAP_FPS) : GULL_GLIDE;
        // Banks into the turn: nose follows the vertical screen motion a little.
        tilt = Phaser.Math.Clamp(vy * 0.12, -14, 14);
        break;
      }
      case 'aim':
        frame = this.phaseT < FLARE_TIME ? GULL_FLARE : flap(HOVER_FPS);
        tilt = this.phaseT < FLARE_TIME ? -18 : -6;
        break;
      case 'dive':
        frame = GULL_DIVE;
        tilt = Phaser.Math.RadToDeg(Math.atan2(vy, Math.max(1, Math.abs(vx))));
        tilt = Phaser.Math.Clamp(tilt, -10, 70);
        break;
      case 'rise':
        frame = this.phaseT < FLARE_TIME ? GULL_FLARE : flap(TAKEOFF_FPS);
        tilt = -20;
        break;
      case 'dazed':
        frame = GULL_DAZED + (Math.floor(this.time * 2.8) % 2);
        tilt = Math.sin(this.time * 9) * 7;
        break;
      default:
        frame = GULL_FLARE;
    }
    const snap = b.phase === 'dazed' || b.phase === 'down';
    this.tilt = snap ? tilt : this.tilt + (tilt - this.tilt) * Math.min(1, dt * 12);

    const standing = frame >= GULL_DAZED;
    let x = p.x;
    let y = standing ? p.y : p.y - FLY_LIFT * PX;
    let angle = this.tilt * this.facing;
    let alpha = 1;
    if (b.phase === 'down') {
      // Defeated: a pause, then it tumbles away and fades.
      this.downT += dt;
      const k = Math.max(0, this.downT - 0.3);
      angle = k * 420 * this.facing;
      y += k * k * 60;
      alpha = Math.max(0, 1 - k / 0.9);
    }
    this.sprite
      .setTexture(...tex(this.scene, gullKey(frame, this.kind)))
      .setOrigin(standing ? 0.5 : GULL_BODY_ORIGIN[0], standing ? GULL_ORIGIN_Y : GULL_BODY_ORIGIN[1])
      .setFlipX(this.facing < 0)
      .setPosition(x, y)
      .setAngle(angle)
      .setAlpha(alpha)
      .setVisible(alpha > 0)
      .setDepth(b.z > b.floorZ + 1 ? 1.4e7 : entityDepth(b.x, b.y, b.z, 0.45, 5));

    // Dazed: three stars circling the head.
    const dazed = b.phase === 'dazed';
    this.stars.forEach((s, i) => {
      s.setVisible(dazed);
      if (!dazed) return;
      const a = this.time * 5 + (i / 3) * Math.PI * 2;
      const hx = p.x + HEAD[0] * PX * this.facing;
      const hy = p.y + HEAD[1] * PX - 8;
      s.setPosition(hx + Math.cos(a) * 12, hy + Math.sin(a) * 4).setDepth(this.sprite.depth + (Math.sin(a) > 0 ? 1 : -1));
    });

    if (b.phase === 'down' && b.timer === 0) {
      this.shadow.setVisible(false);
      this.target.setVisible(false);
    }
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

  /** Dust ring and a few feathers where the dive hits the ground. */
  private slamDust(): void {
    const b = this.boss;
    const p = worldToScreen(b.x, b.y, b.z);
    const depth = entityDepth(b.x, b.y, b.z, 0.5, 6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const puff = this.scene.add.image(p.x, p.y, TEX.puff).setTint(0xd8cfb8).setAlpha(0.8).setScale(0.6).setDepth(depth);
      this.scene.tweens.add({ targets: puff, x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 12 - 4, scale: 1.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => puff.destroy() });
    }
    this.feathers(5, 18);
  }

  /** Loose feathers that flutter down and fade. */
  private feathers(n: number, spread: number): void {
    const b = this.boss;
    const p = worldToScreen(b.x, b.y, b.z);
    const cy = p.y - 16;
    const color = this.kind === 'corvo' ? 0x3a3846 : this.kind === 'gufo' ? 0xb08858 : 0xf4f4f0;
    for (let i = 0; i < n; i++) {
      const f = this.scene.add.image(p.x, cy, ...tex(this.scene, TEX.leaf)).setTintFill(color).setScale(1.2).setAngle(Math.random() * 360).setDepth(this.sprite.depth + 1);
      const dx = (Math.random() - 0.5) * 2 * spread;
      const sway = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 8);
      this.scene.tweens.add({ targets: f, x: p.x + dx, y: cy - 10 - Math.random() * 14, duration: 260, ease: 'Quad.easeOut' });
      this.scene.tweens.add({ targets: f, x: `+=${sway}`, yoyo: true, repeat: 2, duration: 240, delay: 260, ease: 'Sine.easeInOut' });
      this.scene.tweens.add({ targets: f, y: cy + 26 + Math.random() * 10, angle: `+=${sway * 12}`, alpha: 0, duration: 1300, delay: 260, ease: 'Sine.easeIn', onComplete: () => f.destroy() });
    }
  }
}
