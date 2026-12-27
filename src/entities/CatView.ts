import Phaser from 'phaser';
import type { Breed } from '../core/breeds';
import { isDashing, ledgeAhead, type Cat } from '../core/cat';
import { choosePose, viewFor, type CatViewName, type Pose } from '../core/catPose';
import type { DrownFrame } from '../core/drown';
import { WATER_Z, TILE_Z } from '../config';
import { entityDepth, frontDiagonal } from '../core/depth';
import { cellTopCorner, worldToScreen } from '../core/iso';
import { isOccluded } from '../core/occlusion';
import type { CollisionWorld } from '../core/world';
import { CAT_DISPLAY_SCALE, CAT_LEVEL_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatTextures } from '../render/catArt';
import { dust } from '../render/effects';
import { TEX } from '../render/placeholders';
import { badColor, goodColor } from '../render/palette';
import { colorblind } from '../systems/settings';

const SHADOW_ALPHA = 0.35;
/** Show the landing guide when the feet are at least this high above the surface below. */
const GUIDE_MIN_HEIGHT = 0.35;
/** Above everything in the world: the silhouette shows through terrain. */
const SILHOUETTE_DEPTH = 1e7;
const SILHOUETTE_COLOR = 0xffd27f;
/** Landing squash duration, s. */
const LAND_SQUASH_TIME = 0.14;
/** Fall speed (tiles/s) that maps to a full-strength landing. */
const HARD_LANDING_VZ = 14;
/** Duration of the climb-onto-a-ledge pose, s, and how far below the ledge the sprite starts, px. */
const CLIMB_TIME = 0.18;
const CLIMB_DROP = 14;

/**
 * Renders a Cat: animated sprite for the chosen breed, drop shadow, landing guide while airborne,
 * a silhouette when terrain hides it, and landing / running dust.
 */
export class CatView {
  readonly sprite: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  private readonly guideTile: Phaser.GameObjects.Image;
  private readonly guideLine: Phaser.GameObjects.Graphics;
  private readonly silhouette: Phaser.GameObjects.Image;
  /** Outline on the ledge ahead while airborne: green = still reachable, red = too high. */
  private readonly ledgeMark: Phaser.GameObjects.Image;
  /** ✓ / ✕ over the ledge marker in colour-blind mode. */
  private readonly ledgeSign: Phaser.GameObjects.Text;
  private readonly baseScale: number;
  private time = 0;
  /** Seconds standing still doing nothing (sit / nap poses). */
  private idleTime = 0;
  /** Seconds left of the climb-onto-a-ledge animation. */
  private climbT = 0;
  /** Called on each footfall of the run cycle (footstep sounds). */
  onStep?: () => void;
  /** Called on a hard landing with its strength 0..1 (force feedback). */
  onLand?: (k: number) => void;
  private zzz?: Phaser.GameObjects.Text;
  private runDistance = 0;
  private pose: Pose = { name: 'idle', frame: 0 };
  private wasGrounded = true;
  /** Lowest vz seen while airborne, for landing strength. */
  private airVz = 0;
  private squash = 0;
  private squashStrength = 0;
  private alpha = 1;

  constructor(
    private scene: Phaser.Scene,
    breed: Breed,
    private heights: number[][],
    private skin: string = breed.id,
  ) {
    ensureCatTextures(scene, skin);
    this.baseScale = CAT_DISPLAY_SCALE * CAT_LEVEL_SCALE * breed.size;
    this.shadow = scene.add.image(0, 0, TEX.shadow).setAlpha(SHADOW_ALPHA);
    this.guideTile = scene.add.image(0, 0, TEX.guide).setOrigin(0.5, 0).setVisible(false);
    this.guideLine = scene.add.graphics().setVisible(false);
    this.ledgeMark = scene.add.image(0, 0, TEX.guide).setOrigin(0.5, 0).setVisible(false);
    this.ledgeSign = scene.add
      .text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#ffffff', stroke: '#1d1a24', strokeThickness: 4 })
      .setOrigin(0.5)
      .setVisible(false);
    this.sprite = scene.add.image(0, 0, catTextureKey(skin, 'idle')).setOrigin(0.5, CAT_ORIGIN_Y).setScale(this.baseScale);
    this.silhouette = scene.add
      .image(0, 0, catTextureKey(skin, 'idle'))
      .setOrigin(0.5, CAT_ORIGIN_Y)
      .setTintFill(SILHOUETTE_COLOR)
      .setDepth(SILHOUETTE_DEPTH)
      .setVisible(false);
  }

  /** Invulnerability blink etc. */
  setAlpha(a: number): void {
    this.alpha = a;
  }

  /** Hides the helpers (guide, silhouette, shadow), e.g. while the exit animation plays. */
  hideExtras(): void {
    this.zzz?.setVisible(false);
    this.ledgeMark.setVisible(false);
    this.ledgeSign.setVisible(false);
    this.guideTile.setVisible(false);
    this.guideLine.setVisible(false);
    this.silhouette.setVisible(false);
    this.shadow.setVisible(false);
  }

  /** The cat just pulled itself up onto a ledge: play the climb for a moment. */
  grab(): void {
    this.climbT = CLIMB_TIME;
    this.squash = 0;
  }

  /** Floating "z" over a napping cat. */
  private napZzz(on: boolean, x: number, y: number, z: number): void {
    if (!on) {
      this.zzz?.setVisible(false);
      return;
    }
    const p = worldToScreen(x, y, z);
    this.zzz ??= this.scene.add.text(0, 0, 'z', { fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold', color: '#ffffff', stroke: '#2b2118', strokeThickness: 3 }).setResolution(2);
    const ph = (this.time * 0.6) % 1;
    this.zzz
      .setVisible(true)
      .setText(ph < 0.33 ? 'z' : ph < 0.66 ? 'zZ' : 'zZz')
      .setPosition(p.x + 8 + ph * 6, p.y - 26 - ph * 10)
      .setAlpha(1 - ph * 0.6)
      .setDepth(this.sprite.depth + 1);
  }

  /** Called on respawn/teleport: no landing effects for the snap. */
  reset(): void {
    this.sprite.setCrop().setAngle(0).setVisible(true);
    this.silhouette.setCrop().setAngle(0);
    this.idleTime = 0;
    this.wasGrounded = true;
    this.airVz = 0;
    this.squash = 0;
  }

  /**
   * In the water (see core/drown.ts): only the part above the surface shows. Splash: the falling
   * pose; struggle: paddling fast, turning this way and that, rocking; sink: going under.
   */
  swim(cat: Cat, f: DrownFrame, t: number, dt = 0): void {
    this.time += dt;
    this.hideExtras();
    const b = cat.body;
    let pose: Pose = { name: 'fall', frame: 0 };
    let view: CatViewName = 'front';
    let flip = false;
    let angle = 0;
    let jx = 0;
    if (f.phase === 'struggle') {
      pose = { name: 'run', frame: Math.floor(t * 16) % 4 };
      // Flailing: turns every few tenths of a second.
      const turn = Math.floor(t * 3.2) % 4;
      view = turn === 1 || turn === 3 ? 'side' : 'front34';
      flip = turn >= 2;
      angle = Math.sin(t * 11) * 12 + Math.sin(t * 23) * 4;
      jx = Math.sin(t * 7) * 2;
    } else if (f.phase === 'splash') view = 'front34';
    else angle = Math.sin(t * 6) * 6 * (1 - f.k);
    const key = catTextureKey(this.skin, pose.name, pose.frame, view);
    const water = worldToScreen(b.x, b.y, WATER_Z);
    const feetY = water.y + f.depth * TILE_Z + 2;
    this.sprite
      .setTexture(key)
      .setFlipX(flip)
      .setPosition(water.x + jx, feetY)
      .setAngle(angle)
      .setScale(this.baseScale)
      .setDepth(entityDepth(b.x, b.y, WATER_Z, b.r) + 0.5)
      .setAlpha(1);
    // Crop at the waterline (crop is in texture px; the origin is at the feet).
    const fh = this.sprite.frame.height;
    const top = feetY - CAT_ORIGIN_Y * fh * this.baseScale;
    const visible = Phaser.Math.Clamp((water.y + 3 - top) / this.baseScale, 0, fh);
    this.sprite.setCrop(0, 0, this.sprite.frame.width, visible).setVisible(visible > 0);
  }

  sync(cat: Cat, world: CollisionWorld, dt = 0): void {
    const b = cat.body;
    const speed = Math.hypot(b.vx, b.vy);
    this.time += dt;
    if (b.grounded) this.runDistance += speed * dt;

    // --- landing: squash + dust scaled by impact speed
    if (!b.grounded) this.airVz = Math.min(this.airVz, b.vz);
    if (b.grounded && !this.wasGrounded) {
      const k = Phaser.Math.Clamp(-this.airVz / HARD_LANDING_VZ, 0, 1);
      if (k > 0.25) {
        this.squash = LAND_SQUASH_TIME;
        this.squashStrength = k;
        dust(this.scene, b.x, b.y, b.z, entityDepth(b.x, b.y, b.z, b.r, 6), k);
        this.onLand?.(k);
      }
      this.airVz = 0;
    }
    this.wasGrounded = b.grounded;
    this.squash = Math.max(0, this.squash - dt);

    // --- pose
    const still = b.grounded && speed < 0.05 && !isDashing(cat) && cat.scratchTimer <= 0;
    this.idleTime = still ? this.idleTime + dt : 0;
    const prevPose = this.pose;
    this.climbT = Math.max(0, this.climbT - dt);
    this.pose = this.climbT > 0 ? { name: 'climb', frame: 0 } : choosePose({
      idleTime: this.idleTime,
      grounded: b.grounded,
      vz: b.vz,
      speed,
      dashing: isDashing(cat),
      scratching: cat.scratchTimer > 0,
      runDistance: this.runDistance,
      time: this.time,
    });
    // A paw hits the ground on run frames 0 and 2: small puff.
    if (this.pose.name === 'run' && this.pose.frame % 2 === 0 && (prevPose.name !== 'run' || prevPose.frame !== this.pose.frame)) {
      dust(this.scene, b.x - cat.facingX * 0.15, b.y - cat.facingY * 0.15, b.z, entityDepth(b.x, b.y, b.z, b.r, 4), 0.05);
      if (this.pose.frame === 0) this.onStep?.();
    }
    this.napZzz(this.pose.name === 'sleep', b.x, b.y, b.z);
    // One of 8 screen directions: 5 drawn views, 3 of them mirrored.
    const dir = viewFor(cat.facingX, cat.facingY);
    const key = catTextureKey(this.skin, this.pose.name, this.pose.frame, dir.view);

    const p = worldToScreen(b.x, b.y, b.z);
    const depth = entityDepth(b.x, b.y, b.z, b.r);
    const climbDrop = (this.climbT / CLIMB_TIME) * CLIMB_DROP;
    this.sprite.setTexture(key).setFlipX(dir.flip).setPosition(p.x, p.y + 2 + climbDrop).setDepth(depth).setAlpha(this.alpha);

    // Stretch when rising fast, squash when falling, squash hard on landing.
    let sx = 1;
    let sy = 1;
    if (this.squash > 0) {
      const t = this.squash / LAND_SQUASH_TIME;
      const s = 0.28 * this.squashStrength * Math.sin(t * Math.PI);
      sx = 1 + s;
      sy = 1 - s;
    } else if (!b.grounded) {
      const s = Phaser.Math.Clamp(b.vz / 30, -0.1, 0.12);
      sx = 1 - s * 0.6;
      sy = 1 + s;
    }
    this.sprite.setScale(this.baseScale * sx, this.baseScale * sy);

    // --- shadow + landing guide
    const ground = world.surfaceBelow(b.x, b.y, b.z, b.r);
    if (ground === null) {
      this.shadow.setVisible(false);
      this.guideTile.setVisible(false);
      this.guideLine.setVisible(false);
    } else {
      const gp = worldToScreen(b.x, b.y, ground);
      const k = Phaser.Math.Clamp(1 - (b.z - ground) / 4, 0.4, 1);
      const groundDepth = entityDepth(b.x, b.y, ground, b.r, 1);
      this.shadow
        .setVisible(true)
        .setPosition(gp.x, gp.y)
        .setScale(k * 0.9)
        .setAlpha(SHADOW_ALPHA * k)
        .setDepth(groundDepth);

      const high = !b.grounded && b.z - ground > GUIDE_MIN_HEIGHT;
      this.guideTile.setVisible(high);
      this.guideLine.setVisible(high);
      if (high) {
        const cx = Math.floor(b.x);
        const cy = Math.floor(b.y);
        const tp = cellTopCorner(cx, cy, ground);
        const pulse = 0.55 + 0.25 * Math.sin(this.time * 14);
        this.guideTile.setPosition(tp.x, tp.y).setDepth(groundDepth - 0.5).setAlpha(pulse);
        // Dotted plumb line from the feet to the shadow.
        const g = this.guideLine.clear().setDepth(groundDepth + 0.5);
        g.fillStyle(0xffffff, 0.55);
        for (let y = p.y + 6; y < gp.y - 2; y += 7) g.fillRect(p.x - 1, y, 2, 3.5);
      }
    }

    // --- ledge ahead: can I still get up there?
    const ledge = ledgeAhead(cat, world);
    this.ledgeMark.setVisible(!!ledge);
    this.ledgeSign.setVisible(!!ledge && colorblind.get());
    if (ledge) {
      const tp = cellTopCorner(ledge.cx, ledge.cy, ledge.top);
      if (colorblind.get()) this.ledgeSign.setText(ledge.reachable ? '✓' : '✕').setPosition(tp.x, tp.y + 16).setDepth(entityDepth(ledge.cx + 0.5, ledge.cy + 0.5, ledge.top, 0.5, 9));
      this.ledgeMark
        .setPosition(tp.x, tp.y)
        .setTintFill(ledge.reachable ? goodColor() : badColor())
        .setAlpha(0.35 + 0.15 * Math.sin(this.time * 12))
        .setDepth(entityDepth(ledge.cx + 0.5, ledge.cy + 0.5, ledge.top, 0.5, 1));
    }

    // --- silhouette when terrain in front covers the cat
    const hidden = isOccluded(this.heights, b.x, b.y, b.z, frontDiagonal(b.x, b.y, b.r));
    this.silhouette.setVisible(hidden);
    if (hidden)
      this.silhouette
        .setTexture(key)
        .setPosition(this.sprite.x, this.sprite.y)
        .setFlipX(this.sprite.flipX)
        .setScale(this.sprite.scaleX, this.sprite.scaleY)
        .setAlpha(0.45 * this.alpha);
  }
}
