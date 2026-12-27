import type Phaser from 'phaser';
import { viewFor } from '../core/catPose';
import { entityDepth } from '../core/depth';
import { FRIENDS, TALK_RANGE, type FriendId } from '../core/friends';
import { t } from '../core/i18n';
import { worldToScreen } from '../core/iso';
import type { FriendDef } from '../level/schema';
import { CAT_DISPLAY_SCALE, CAT_LEVEL_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatPoses } from '../render/catArt';
import { Speech } from './Speech';

/** Px from the feet to the tip of the balloon's tail. */
const HEAD = 34 * CAT_LEVEL_SCALE;
/** Once thanked, the words stay at least this long, seconds. */
const THANKS_TIME = 7;

type Line = 'ask' | 'thanks' | 'bye';

/** A cat to meet: sits (or sleeps) in its place, looks at the player's cat and speaks when it is near. */
export class Friend {
  readonly sprite: Phaser.GameObjects.Image;
  readonly id: FriendId;
  readonly x: number;
  readonly y: number;
  /** Already invited, in this visit or an earlier one. */
  met: boolean;
  /** What the open balloon says, null when silent. */
  line: Line | null = null;
  private speech?: Speech;
  private thanks = 0;
  private time = 0;
  private cat = { x: 0, y: 0, z: 0 };
  private fx = 1;
  private fy = 1;

  constructor(
    private scene: Phaser.Scene,
    readonly def: FriendDef,
    readonly z: number,
    met: boolean,
  ) {
    this.id = def.id as FriendId;
    this.met = met;
    this.x = def.x + 0.5;
    this.y = def.y + 0.5;
    ensureCatPoses(scene, this.skin, ['sit', 'sleep']);
    this.sprite = scene.add.image(0, 0, catTextureKey(this.skin, 'sit')).setOrigin(0.5, CAT_ORIGIN_Y).setScale(CAT_DISPLAY_SCALE * CAT_LEVEL_SCALE);
    this.render();
  }

  private get skin(): string {
    return FRIENDS[this.id].skin;
  }

  get asleep(): boolean {
    return this.def.want === 'miao' && !this.met;
  }

  get name(): string {
    return t(`friend.${this.id}.name`);
  }

  /** The favour is done: says thanks. */
  thank(): void {
    this.met = true;
    this.thanks = THANKS_TIME;
  }

  /** Follows the cat with its eyes and opens or closes the balloon. */
  update(dt: number, cat: { x: number; y: number; z: number }): void {
    this.time += dt;
    this.cat = { x: cat.x, y: cat.y, z: cat.z };
    this.thanks = Math.max(0, this.thanks - dt);
    const dx = cat.x - this.x;
    const dy = cat.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.3 && d < 6 && !this.asleep) {
      this.fx = dx;
      this.fy = dy;
    }
    // Some slack on the way out, so the balloon does not flicker at the edge.
    const near = d < TALK_RANGE + (this.line ? 0.6 : 0) && Math.abs(cat.z - this.z) < 1.5;
    this.say(this.thanks > 0 ? 'thanks' : !near ? null : this.met ? 'bye' : 'ask');
  }

  private say(line: Line | null): void {
    if (line === this.line) return;
    this.line = line;
    this.speech?.destroy();
    this.speech = line ? new Speech(this.scene, this.name, t(`friend.${this.id}.${line}`)) : undefined;
  }

  render(): void {
    const p = worldToScreen(this.x, this.y, this.z);
    const { view, flip } = viewFor(this.fx, this.fy);
    const frame = Math.floor(this.time / 0.7) % 2;
    this.sprite
      .setTexture(catTextureKey(this.skin, this.asleep ? 'sleep' : 'sit', frame, view))
      .setFlipX(flip)
      .setPosition(p.x, p.y + 2)
      .setDepth(entityDepth(this.x, this.y, this.z, 0.3, 4));
    if (!this.speech) return;
    // Higher if the cat stands behind: its balloon must not hide it.
    const c = worldToScreen(this.cat.x, this.cat.y, this.cat.z);
    const top = Math.abs(c.x - p.x) < 110 ? Math.min(p.y, c.y) : p.y;
    this.speech.box.setPosition(p.x, top - HEAD);
  }
}
