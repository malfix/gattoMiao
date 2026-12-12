import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { LEVELS } from '../config';
import { describeAction } from '../core/bindings';
import { newRun } from '../core/rules';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatTextures } from '../render/catArt';
import { audio } from '../systems/AudioSystem';
import { progressStore } from '../systems/progressStore';
import { galleryStore } from '../systems/galleryStore';
import { printStore } from '../systems/printStore';
import { dailyKey, dailyStore } from '../systems/dailyStore';
import { todayKey } from '../core/daily';
import { formatTime } from '../core/progress';
import { catBreed, catSkin, keyBindings, language, padBindings } from '../systems/settings';
import { breedName, t } from '../core/i18n';
import { applyDocumentLanguage } from '../systems/documentLanguage';
import { describeKeys, describeMove } from '../core/keyBindings';
import { MenuNav } from './menuNav';

/** Standard mapping: Y opens the options from anywhere in the menu. */
const PAD_OPTIONS = 3;

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

interface Item {
  label: string;
  run(): void;
}

/** The level editor is a separate page mode (?editor): it reloads without the game. */
const openEditor = () => (window.location.href = `${window.location.pathname}?editor`);

export class MenuScene extends Phaser.Scene {
  private items: Item[] = [];
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private cursor = 0;
  private leaving = false;
  private nav!: MenuNav;

  constructor() {
    super('Menu');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.cursor = 0;
    this.leaving = false;
    audio.playMusic('menu');
    this.add
      .text(width / 2, height * 0.12, 'gattoMiao', { ...TEXT, fontSize: '72px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 10 })
      .setOrigin(0.5);
    const breed = catBreed.get();
    const skin = catSkin();
    ensureCatTextures(this, skin);
    const cat = this.add
      .image(width * 0.15, height * 0.5, catTextureKey(skin, 'idle'))
      .setOrigin(0.5, CAT_ORIGIN_Y)
      .setScale(CAT_DISPLAY_SCALE * 2.6 * breed.size);
    // Hop in place every so often: jump pose going up, fall pose coming down, idle in between.
    const baseY = cat.y;
    const hop = () => {
      cat.setTexture(catTextureKey(skin, 'jump'));
      this.tweens.add({
        targets: cat,
        y: baseY - 22,
        duration: 380,
        ease: 'Quad.Out',
        onComplete: () => {
          cat.setTexture(catTextureKey(skin, 'fall'));
          this.tweens.add({ targets: cat, y: baseY, duration: 380, ease: 'Quad.In', onComplete: () => cat.setTexture(catTextureKey(skin, 'idle')) });
        },
      });
    };
    this.time.addEvent({ delay: 1600, loop: true, callback: hop });

    const done = Object.keys(progressStore.get().levels).filter((k) => (LEVELS as readonly string[]).includes(k)).length;
    this.items = [
      { label: t('menu.newGame'), run: () => this.startGame() },
      { label: this.dailyLabel(), run: () => this.startDaily() },
      { label: t('menu.levels', { done, total: LEVELS.length }), run: () => this.go('Map') },
      { label: t('menu.cat', { breed: breedName(breed) }), run: () => this.go('CatSelect') },
      { label: t('menu.controls'), run: () => this.go('Options') },
      { label: t('menu.language'), run: () => this.toggleLanguage() },
      { label: t('menu.settings'), run: () => this.go('Settings') },
      { label: t('menu.stats'), run: () => this.go('Stats') },
      { label: t('menu.album', { n: printStore.count() }), run: () => this.go('Album') },
      { label: t('menu.gallery', { n: galleryStore.list().length }), run: () => this.go('Gallery') },
      { label: t('menu.editor'), run: () => openEditor() },
    ];
    this.itemTexts = this.items.map((_, i) =>
      this.add
        .text(width / 2, height * 0.245 + i * 24, '', { ...TEXT, fontSize: '20px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.activate(i)),
    );

    const k = keyBindings.get();
    const col = (keys: string, what: string, w: number) => `${keys.padEnd(Math.max(w, keys.length + 2))}${what}`;
    const controls = [
      `${col(describeMove(k), t('menu.move'), 18)}   ${col(describeKeys(k, 'jump'), t('menu.jump'), 10)}`,
      `${col(describeKeys(k, 'dash'), t('menu.dash'), 18)}   ${col(describeKeys(k, 'scratch'), t('menu.scratch'), 10)}`,
      `${col(describeKeys(k, 'pause'), t('menu.pause'), 18)}   ${col('M', t('menu.audio'), 10)}`,
      this.padLine(),
      t('menu.shortcuts'),
    ];
    this.add
      .text(width / 2, height * 0.885, controls.join('\n'), { ...TEXT, fontSize: '13px', lineSpacing: 2, color: '#cfc4dc' })
      .setOrigin(0.5);

    this.nav = new MenuNav(this, {
      move: (d) => this.select((this.cursor + d + this.items.length) % this.items.length),
      confirm: () => this.activate(this.cursor),
      blocked: () => this.leaving,
      padButton: (index) => {
        if (index !== PAD_OPTIONS || this.leaving) return false;
        this.go('Options');
        return true;
      },
    });
    this.input.keyboard?.on('keydown-O', () => this.go('Options'));
    this.input.keyboard?.on('keydown-L', () => this.go('LevelSelect'));
    this.input.keyboard?.on('keydown-P', () => this.go('Map'));
    this.input.keyboard?.on('keydown-D', () => this.startDaily());
    this.input.keyboard?.on('keydown-B', () => this.go('Album'));
    this.input.keyboard?.on('keydown-G', () => this.go('CatSelect'));
    this.input.keyboard?.on('keydown-E', () => !this.leaving && openEditor());
    this.input.keyboard?.on('keydown-T', () => this.go('Stats'));
    this.input.keyboard?.on('keydown-I', () => this.go('Settings'));
    this.input.keyboard?.on('keydown-C', () => this.go('Gallery'));
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private select(i: number): void {
    if (this.leaving || i === this.cursor) return;
    this.cursor = i;
    audio.play('select');
    this.refresh();
  }

  private activate(i: number): void {
    if (this.leaving) return;
    this.cursor = i;
    this.items[i]!.run();
  }

  private startGame(): void {
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.registry.set('run', newRun());
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('Game', { levelKey: LEVELS[0] }),
    );
  }

  private dailyLabel(): string {
    const best = dailyStore.best(todayKey());
    return best === null ? t('menu.daily') : t('menu.dailyBest', { time: formatTime(best) });
  }

  /** Today's generated challenge (core/daily.ts): a fresh run on it. */
  private startDaily(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    const key = dailyKey(todayKey());
    this.registry.set('run', newRun(key));
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelKey: key }));
  }

  private go(scene: 'LevelSelect' | 'Map' | 'Options' | 'CatSelect' | 'Stats' | 'Settings' | 'Gallery' | 'Album'): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.scene.start(scene);
  }

  private refresh(): void {
    this.itemTexts.forEach((text, i) => {
      const selected = i === this.cursor;
      text.setText(selected ? `▶ ${this.items[i]!.label} ◀` : this.items[i]!.label).setColor(selected ? '#ffd27f' : '#fff4dc');
    });
  }

  private padLine(): string {
    const b = padBindings.get();
    return t('menu.pad', {
      jump: describeAction(b, 'jump'),
      dash: describeAction(b, 'dash'),
      scratch: describeAction(b, 'scratch'),
      pause: describeAction(b, 'pause'),
    });
  }

  /** Switches Italian ↔ English and redraws the menu. */
  private toggleLanguage(): void {
    if (this.leaving) return;
    audio.unlock();
    audio.play('select');
    language.set(language.get() === 'it' ? 'en' : 'it');
    applyDocumentLanguage();
    this.scene.restart();
  }
}
