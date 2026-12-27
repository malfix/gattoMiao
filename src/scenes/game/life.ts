import Phaser from 'phaser';
import { STEP } from '../../config';
import { box, intersects, type Box3 } from '../../core/aabb';
import { isDashing } from '../../core/cat';
import { entityDepth } from '../../core/depth';
import { hearMeow } from '../../core/enemyAI';
import { favourDone, isFriendId, type Favour } from '../../core/friends';
import { t } from '../../core/i18n';
import { worldToScreen } from '../../core/iso';
import { fillKeyHints } from '../../core/keyBindings';
import { hearsMeow, MEOW_COOLDOWN, MEOW_RANGE } from '../../core/meow';
import { POWER_REGROW, POWER_TIME, POWER_WARN, stepPower, type ActivePower } from '../../core/powers';
import { SMASH_RANGE } from '../../core/vases';
import { Friend } from '../../entities/Friend';
import { Thing, YarnBridge } from '../../entities/PowerItem';
import { VaseView } from '../../entities/VaseView';
import { heightAt, type Level } from '../../level/loader';
import type { PowerDef } from '../../level/schema';
import { ring, sparkle, splash } from '../../render/effects';
import { thingKey } from '../../render/lifeArt';
import { tex } from '../../render/outdoorTextures';
import { TEX } from '../../render/placeholders';
import { audio } from '../../systems/AudioSystem';
import { friendStore } from '../../systems/friendStore';
import { rumble } from '../../systems/haptics';
import { keyBindings } from '../../systems/settings';
import { touchInput, touchLabels } from '../../systems/touchInput';
import type { GameScene } from '../GameScene';
import { breakCrate, knock } from './combat';
import { showTip } from './tips';

/** Over the scenery: what catnip shows, and the clock of the power over the cat. */
const OVER = 1.9e7;

interface PowerSpot {
  thing: Thing;
  def: PowerDef;
  /** Seconds before it grows back (timed powers), once taken. */
  regrow: number;
}
interface Beacon {
  icon: Phaser.GameObjects.Image;
  at: { x: number; y: number; z: number };
  gone: () => boolean;
}

/**
 * The lively side of a level: the meow, vases, powers and the friend with its request. All of it is
 * optional for finishing the level. Made anew on every (re)start of the scene.
 */
export class Life {
  vases: VaseView[] = [];
  spots: PowerSpot[] = [];
  yarns: YarnBridge[] = [];
  friend?: Friend;
  /** What the friend has lost, once it lies on the ground. */
  lost?: Thing;
  favour: Favour = { called: false, item: false, knocked: 0 };
  power: ActivePower | null = null;
  private meowWait = 0;
  private beacons: Beacon[] = [];
  private clock?: Phaser.GameObjects.Graphics;
  private clockIcon?: Phaser.GameObjects.Image;

  constructor(
    private s: GameScene,
    level: Level,
  ) {
    const top = (x: number, y: number) => heightAt(level, x, y);
    for (const v of level.vases) this.vases.push(new VaseView(s, s.world!, v.x, v.y, top(v.x, v.y), v.contains === 'oggetto'));
    for (const def of level.powers) this.spots.push({ def, regrow: 0, thing: new Thing(s, def.kind, def.x + 0.5, def.y + 0.5, top(def.x, def.y)) });
    const f = level.friend;
    // Variants are for speed and skill: nobody to talk to there.
    if (!f || s.variant || !isFriendId(f.id)) return;
    this.friend = new Friend(s, f, top(f.x, f.y), !s.isCustom && friendStore.has(f.id));
    if (this.friend.met) for (const v of this.vases) v.full = false;
    else if (f.at) this.lose(f.at[0] + 0.5, f.at[1] + 0.5, top(f.at[0], f.at[1]));
  }

  /** The friend's thing lies here. */
  private lose(x: number, y: number, z: number): void {
    this.lost = new Thing(this.s, this.friend!.def.thing!, x, y, z);
  }

  get unseen(): boolean {
    return this.power?.kind === 'ombra';
  }
  has(kind: ActivePower['kind']): boolean {
    return this.power?.kind === kind;
  }

  // ---------------------------------------------------------------- the voice
  private meow(): void {
    const { s } = this;
    const b = s.cat!.body;
    this.meowWait = MEOW_COOLDOWN;
    audio.play('meow');
    rumble('meow');
    s.shout(t('game.meow'));
    this.waves(b.x, b.y, b.z);
    for (const r of s.roombas) if (!r.dead && hearsMeow(b, r) && hearMeow(r.brain, b.x, b.y)) r.wonder();
    if (this.friend && hearsMeow(b, this.friend)) this.favour.called = true;
  }

  /** Three rings of sound running over the ground, as far as the meow is heard. */
  private waves(x: number, y: number, z: number): void {
    const g = this.s.add.graphics().setDepth(entityDepth(x, y, z, 0.3, 1));
    const o = worldToScreen(x, y, z);
    const wave = { k: 0 };
    this.s.tweens.add({
      targets: wave,
      k: 1,
      duration: 520,
      ease: 'Quad.Out',
      onUpdate: () => {
        g.clear();
        for (const lag of [0, 0.16, 0.32]) {
          const k = wave.k - lag;
          if (k <= 0) continue;
          // A circle on the ground is an ellipse twice as wide as high.
          const w = MEOW_RANGE * k * 64 * Math.SQRT2;
          g.lineStyle(2.5, 0xffffff, 0.75 * (1 - wave.k)).strokeEllipse(o.x, o.y, w, w / 2, 40);
        }
      },
      onComplete: () => g.destroy(),
    });
  }

  // ---------------------------------------------------------------- each step
  /** After the cat has moved and scratched. */
  update(meow: boolean, swing: Box3 | null, catBox: Box3): void {
    this.meowWait = Math.max(0, this.meowWait - STEP);
    if (meow && this.meowWait === 0) this.meow();
    this.stepVases(swing, catBox);
    this.stepPowers(catBox);
    this.stepFriend(catBox);
  }

  private stepVases(swing: Box3 | null, catBox: Box3): void {
    const { s } = this;
    const cat = s.cat!;
    const b = cat.body;
    const reach = box(catBox.minX - 0.12, catBox.minY - 0.12, catBox.minZ, catBox.maxX + 0.12, catBox.maxY + 0.12, catBox.maxZ);
    for (const v of this.vases) {
      const pawed = swing !== null && v.lastSwing !== cat.scratchId && intersects(swing, v.box);
      if (v.atRest && (pawed || (isDashing(cat) && intersects(reach, v.box)))) {
        v.lastSwing = cat.scratchId;
        audio.play(v.push(b.x, b.y) ? 'box' : 'tink');
        rumble('box');
      }
      const st = v.state;
      const plate = v.atRest ? s.levers.find((l) => l.plateTime !== null && intersects(v.box, l.hitbox)) : undefined;
      // The weight of a vase keeps a plate down for good.
      if (plate?.pull()) audio.play('lever');
      const ev = v.update(STEP, plate !== undefined, catBox);
      if (ev === 'splash') {
        audio.play('splash');
        splash(s, st.x, st.y, 0, entityDepth(st.x, st.y, 0, 0.3, 4));
      } else if (ev === 'smash') this.smash(v);
    }
  }

  /** A vase breaks on the ground: enemies around are hit, crates and old planks under it give way. */
  private smash(v: VaseView): void {
    const { s } = this;
    const { x, y, z } = v.state;
    audio.play('smash');
    rumble('crate');
    s.shake(110, 0.004);
    const c = worldToScreen(x, y, z);
    const depth = entityDepth(x, y, z, 0.3, 6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const shard = s.add.image(c.x, c.y - 6, TEX.spark).setTint(i % 3 ? 0x3f8fd6 : 0xfff3d6).setDepth(depth).setScale(1.3);
      s.tweens.add({ targets: shard, x: c.x + Math.cos(a) * 34, y: c.y + Math.sin(a) * 17 - 4, angle: 220, alpha: 0, duration: 480, ease: 'Quad.Out', onComplete: () => shard.destroy() });
    }
    for (const r of s.roombas) if (!r.dead && Math.abs(r.z - z) < 1 && Math.hypot(r.x - x, r.y - y) < SMASH_RANGE) knock(s, r);
    for (const br of s.breakables) if (!br.broken && Math.abs(br.z - z) < 1 && Math.hypot(br.x - x, br.y - y) < 0.9) breakCrate(s, br);
    for (const cr of s.crumbles) if (Math.abs(cr.z - z) < 0.1 && intersects(box(x, y, z - 0.1, x, y, z + 0.1), cr.solid.box, -1e-6)) cr.smash();
    if (v.full && this.friend) {
      v.full = false;
      this.lose(x, y, z);
    }
  }

  private stepPowers(catBox: Box3): void {
    const { s } = this;
    for (const p of this.spots) {
      p.thing.update(STEP);
      if (p.thing.taken) {
        if (p.def.kind === 'gomitolo') continue;
        p.regrow -= STEP;
        if (p.regrow <= 0) p.thing.taken = false;
        continue;
      }
      if (!intersects(catBox, p.thing.hitbox)) continue;
      p.thing.taken = true;
      const { kind } = p.def;
      audio.play('power');
      rumble('bell');
      s.toast(fillKeyHints(t(`power.${kind}`), keyBindings.get(), touchInput.active ? touchLabels() : undefined), 'hint');
      const { x, y, depth } = p.thing.sprite;
      sparkle(s, x, y, depth + 1, 0xfff0a0, 14, 34);
      if (kind === 'gomitolo') {
        this.yarns.push(new YarnBridge(s, s.world!, p.def, p.thing.z));
        continue;
      }
      this.endPower();
      this.power = { kind, left: POWER_TIME[kind] };
      p.regrow = POWER_TIME[kind] + POWER_REGROW;
      if (kind === 'erba') this.reveal();
    }
    for (const y of this.yarns) y.update(STEP);
    if (!this.power) return;
    const e = stepPower(this.power, STEP);
    if (e === 'tick') audio.play('tick');
    else if (e === 'over') {
      audio.play('powerOver');
      this.endPower();
    }
  }

  /** Also when the cat is hurt. */
  endPower(): void {
    this.power = null;
    for (const b of this.beacons) b.icon.destroy();
    this.beacons = [];
  }

  /** Catnip: paw prints, the bell and what the friend has lost show through everything. */
  private reveal(): void {
    const { s } = this;
    const show = (key: string, at: Beacon['at'], gone: () => boolean) => this.beacons.push({ icon: s.add.image(0, 0, ...tex(s, key)).setDepth(OVER), at, gone });
    const centre = (h: Box3) => ({ x: (h.minX + h.maxX) / 2, y: (h.minY + h.maxY) / 2, z: h.minZ });
    for (const p of s.prints) if (!p.collected) show(TEX.paw, centre(p.hitbox), () => p.collected);
    const { bell } = s;
    if (bell && !bell.collected) show(TEX.bell, centre(bell.hitbox), () => bell.collected);
    const { lost } = this;
    if (lost && !lost.taken) show(thingKey(lost.kind), lost, () => lost.taken);
    for (const v of this.vases) if (v.full) show(thingKey(this.friend!.def.thing!), v.state, () => !v.full);
  }

  private stepFriend(catBox: Box3): void {
    const { s, friend, lost, favour } = this;
    if (!friend) return;
    const def = friend.def;
    if (lost && !lost.taken) {
      lost.update(STEP);
      if (intersects(catBox, lost.hitbox)) {
        lost.taken = true;
        favour.item = true;
        audio.play('checkpoint');
        rumble('bell');
        sparkle(s, lost.sprite.x, lost.sprite.y, lost.sprite.depth + 1, 0xffcf4a, 12, 30);
        s.toast(t('game.found', { thing: t(`thing.${def.thing!}`), name: friend.name }));
      }
    }
    if (!friend.met) {
      const down = s.roombas.filter((r) => r.dead).length;
      if (down !== favour.knocked) {
        favour.knocked = down;
        if (def.want === 'nemici') s.toast(t('game.knocked', { name: friend.name, n: Math.min(down, def.n ?? 1), total: def.n ?? 1 }));
      }
      // The sleeper wakes from afar; the others are told in person.
      if (favourDone(def, favour) && (def.want === 'miao' || friend.line === 'ask')) this.invite(friend);
      else if (def.want === 'miao' && friend.line === 'ask') showTip(s, 'meow');
    }
    friend.update(STEP, s.cat!.body);
  }

  private invite(friend: Friend): void {
    const { s } = this;
    friend.thank();
    audio.play('purr');
    audio.play('open');
    rumble('bell');
    const { x, y, depth } = friend.sprite;
    sparkle(s, x, y - 20, depth + 1, 0xff8ab0, 16, 42);
    ring(s, friend.x, friend.y, friend.z, depth - 1);
    if (s.isCustom || !friendStore.add(friend.id)) return;
    const n = friendStore.count();
    s.toast(t('game.friend', { name: friend.name, n, total: friendStore.total }), 'title');
    if (n === friendStore.total) s.time.delayedCall(3200, () => s.toast(t('game.friendsAll'), 'title'));
  }

  // ---------------------------------------------------------------- each frame
  render(cat: { x: number; y: number; z: number; r: number }, sprite: Phaser.GameObjects.Image): void {
    for (const v of this.vases) {
      v.render();
      v.sortAgainst(cat, sprite.depth);
    }
    for (const p of this.spots) p.thing.render();
    for (const y of this.yarns) y.render();
    this.lost?.render();
    this.friend?.render();
    const pulse = 0.5 + 0.5 * Math.sin(this.s.clock * 5);
    for (const b of this.beacons) {
      const p = worldToScreen(b.at.x, b.at.y, b.at.z);
      b.icon
        .setVisible(!b.gone())
        .setPosition(p.x, p.y - 10)
        .setScale(1.25 + 0.3 * pulse)
        .setAlpha(0.65 + 0.35 * pulse);
    }
    this.renderClock(sprite);
  }

  /** Over the cat: what it has, in a ring that empties (and blinks at the end). */
  private renderClock(sprite: Phaser.GameObjects.Image): void {
    const p = this.power;
    this.clock ??= this.s.add.graphics().setDepth(OVER);
    this.clock.clear();
    this.clockIcon?.setVisible(false);
    if (!p) return;
    if (this.unseen) sprite.setAlpha(Math.min(sprite.alpha, 0.55));
    if (p.left < POWER_WARN && Math.floor(p.left * 6) % 2 === 1) return;
    const x = sprite.x;
    const y = sprite.y - 62;
    this.clockIcon ??= this.s.add.image(0, 0, ...tex(this.s, thingKey(p.kind))).setDepth(OVER + 1);
    this.clockIcon.setTexture(...tex(this.s, thingKey(p.kind))).setVisible(true).setPosition(x, y).setScale(0.62);
    this.clock.fillStyle(0xfffdf4, 0.85).fillCircle(x, y, 13);
    this.clock.lineStyle(3.5, 0xff9a3c, 1).beginPath();
    this.clock.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.left / POWER_TIME[p.kind]));
    this.clock.strokePath();
  }
}
