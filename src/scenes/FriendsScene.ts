import Phaser from 'phaser';
import { LEVELS, WORLD_SIZE } from '../config';
import { FRIEND_IDS, FRIENDS } from '../core/friends';
import { levelName, t } from '../core/i18n';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatPoses } from '../render/catArt';
import { rnd } from '../render/canvasKit';
import { setupView, VIEW } from '../render/hidpi';
import { thingKey } from '../render/lifeArt';
import { tex } from '../render/outdoorTextures';
import { DISPLAY_FONT, displaySize } from '../ui/font';
import { audio } from '../systems/AudioSystem';
import { friendStore } from '../systems/friendStore';
import { catSkin } from '../systems/settings';
import { addBackButton } from './menuNav';
import { preloadLevels } from './progressSummary';

const TEXT = { ...DISPLAY_FONT, color: '#fff4dc' };
const SCALE = CAT_DISPLAY_SCALE * 1.9;

/**
 * The moon party on the temple roof: the ten friends, dancing once invited, a shape in the dark until
 * then, with the player's cat in the middle. Choosing one shows its words, or where to find it.
 */
export class FriendsScene extends Phaser.Scene {
  cursor = 0;
  private spots: { x: number; y: number; img: Phaser.GameObjects.Image; met: boolean }[] = [];
  private info!: Phaser.GameObjects.Text;
  private pointer!: Phaser.GameObjects.Text;

  constructor() {
    super('Friends');
  }

  preload(): void {
    preloadLevels(this); // for their names
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(220, 12, 12, 34);
    audio.playMusic('menu');
    const { width, height } = VIEW;
    const cx = width / 2;
    const roof = height * 0.62;
    this.drawNight(width, height, roof);
    const n = friendStore.count();
    const all = n === friendStore.total;
    this.add.text(cx, 40, t('friends.title'), { ...TEXT, fontSize: `${displaySize(34)}px`, color: '#ffe9a8', stroke: '#16142e', strokeThickness: 7 }).setOrigin(0.5);
    this.add
      .text(cx, 76, all ? t('friends.all') : t('friends.count', { n, total: friendStore.total }), { ...TEXT, fontSize: `${displaySize(17)}px`, color: '#cfd6ff' })
      .setOrigin(0.5);

    // Five on each side of the player's cat, on two rows.
    const step = Math.min(86, (width - 120) / 11);
    this.spots = FRIEND_IDS.map((id, i) => {
      const side = i % 2 ? 1 : -1;
      const k = Math.floor(i / 2) + 1;
      return this.cat(id, cx + side * (k + 0.15) * step, roof + (k % 2 ? 26 : 2), friendStore.has(id), i);
    }).sort((a, b) => a.x - b.x);
    const me = catSkin();
    ensureCatPoses(this, me, ['sit'], ['front']);
    this.add.image(cx, roof + 8, catTextureKey(me, 'sit', 0, 'front')).setOrigin(0.5, CAT_ORIGIN_Y).setScale(SCALE * 1.15).setDepth(3);
    if (friendStore.has('tegola')) {
      const star = this.add.image(cx, roof - 126, ...tex(this, thingKey('stella'))).setScale(1.7);
      this.tweens.add({ targets: star, angle: { from: -8, to: 8 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }

    this.pointer = this.add.text(0, 0, '▼', { ...TEXT, fontSize: '18px', color: '#ffd27f' }).setOrigin(0.5, 1).setDepth(6);
    this.info = this.add
      .text(cx, height * 0.84, '', { ...TEXT, fontSize: `${displaySize(17)}px`, align: 'center', wordWrap: { width: Math.min(700, width - 80) } })
      .setOrigin(0.5);
    this.add.text(cx, height * 0.95, t('friends.help'), { ...TEXT, fontSize: '13px', color: '#9aa0cc' }).setOrigin(0.5);

    const back = () => {
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.cursor - 1));
    kb.on('keydown-RIGHT', () => this.select(this.cursor + 1));
    kb.on('keydown-ESC', back);
    kb.on('keydown-ENTER', back);
    this.input.gamepad?.on('down', (_p: unknown, b: Phaser.Input.Gamepad.Button) => {
      if (b.index === 14) this.select(this.cursor - 1);
      else if (b.index === 15) this.select(this.cursor + 1);
      else if (b.index === 0 || b.index === 1) back();
    });
    this.cursor = Math.min(this.cursor, this.spots.length - 1);
    this.refresh();
  }

  private cat(id: (typeof FRIEND_IDS)[number], x: number, y: number, met: boolean, i: number) {
    const { skin } = FRIENDS[id];
    ensureCatPoses(this, skin, ['sit'], ['front']);
    const img = this.add
      .image(x, y, catTextureKey(skin, 'sit', 0, 'front'))
      .setOrigin(0.5, CAT_ORIGIN_Y)
      .setScale(SCALE)
      .setDepth(y > VIEW.height * 0.62 + 10 ? 4 : 2)
      .setData('id', id)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.select(this.spots.findIndex((s) => s.img === img)));
    if (!met) img.setTintFill(0x57529a);
    else {
      this.tweens.add({ targets: img, y: y - 12, duration: 330, delay: (i % 4) * 90, yoyo: true, repeat: -1, ease: 'Quad.Out' });
      this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 660, delay: (i % 4) * 90, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    return { x, y, img, met };
  }

  /** Sky, stars, moon and the temple roof. */
  private drawNight(width: number, height: number, roof: number): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x14133a, 0x14133a, 0x3b2f6e, 0x3b2f6e, 1).fillRect(0, 0, width, height);
    const r = rnd(7);
    for (let i = 0; i < 90; i++) g.fillStyle(0xffffff, 0.25 + r() * 0.6).fillCircle(r() * width, r() * roof, 0.6 + r() * 1.2);
    const [mx, my] = [width / 2, roof - 96];
    for (const [rad, a] of [[120, 0.08], [100, 0.12], [82, 1]] as const) g.fillStyle(0xfff1c0, a).fillCircle(mx, my, rad);
    for (const [x, y, rad] of [[-30, -22, 13], [24, 10, 17], [-12, 34, 9], [40, -34, 7]] as const) g.fillStyle(0xead9a0, 0.7).fillCircle(mx + x, my + y, rad);
    const w = Math.min(width * 0.48, 500);
    g.fillStyle(0x2a1f45, 1).fillPoints([{ x: mx - w, y: roof + 4 }, { x: mx + w, y: roof + 4 }, { x: mx + w + 34, y: roof + 58 }, { x: mx - w - 34, y: roof + 58 }], true);
    g.fillStyle(0x7a3b52, 1).fillPoints([{ x: mx - w, y: roof }, { x: mx + w, y: roof }, { x: mx + w + 26, y: roof + 44 }, { x: mx - w - 26, y: roof + 44 }], true);
    g.lineStyle(2, 0x5a2940, 0.8);
    for (let i = -11; i <= 11; i++) g.lineBetween(mx + (i * w) / 11.5, roof, mx + (i * (w + 26)) / 11.5, roof + 44);
    g.lineStyle(3, 0xffc36b, 0.9).lineBetween(mx - w - 26, roof + 44, mx + w + 26, roof + 44);
    g.fillStyle(0x1d1838, 1).fillRect(0, roof + 58, width, height);
  }

  private select(i: number): void {
    const n = Math.max(0, Math.min(this.spots.length - 1, i));
    if (n === this.cursor) return;
    this.cursor = n;
    audio.play('select');
    this.refresh();
  }

  private refresh(): void {
    const s = this.spots[this.cursor]!;
    const id = s.img.getData('id') as (typeof FRIEND_IDS)[number];
    this.pointer.setPosition(s.x, s.y - 66);
    if (s.met) {
      this.info.setText(`${t(`friend.${id}.name`)}\n${t(`friend.${id}.bye`)}`);
      return;
    }
    const key = FRIENDS[id].level;
    const i = LEVELS.findIndex((k) => k === key);
    const level = levelName(key, (this.cache.json.get(key) as { name?: string } | undefined)?.name ?? `${i + 1}`);
    this.info.setText(t('friends.where', { world: Math.floor(i / WORLD_SIZE) + 1, n: i + 1, level }));
  }
}
