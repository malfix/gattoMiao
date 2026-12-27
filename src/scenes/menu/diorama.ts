import Phaser from 'phaser';
import { worldToScreen } from '../../core/iso';
import type { Material } from '../../level/schema';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatTextures } from '../../render/catArt';
import { DPR } from '../../render/hidpi';
import { inkOverlays } from '../../render/cartoon/overlays';
import { CARTOON } from '../../render/style';
import { aoKey, BLOCK_ORIGIN_Y, decoKey, ensureBlockTexture, ensureWallLine, flushAtlas, rimKey, tex, waterRectKey, WAVE } from '../../render/outdoorTextures';
import type { BlockKind } from '../../render/outdoorArt';
import { TEX } from '../../render/placeholders';
import { DECO_ANCHOR, DECO_H, DECO_W, type DecoKind } from '../../render/waterArt';

/** Look of the island per world: top material, the raised back block, decorations. */
const WORLDS: { top: Material; high: Material; body: BlockKind; deco: DecoKind[] }[] = [
  { top: 'prato', high: 'roccia', body: 'body:terra', deco: ['ciuffo', 'fiori', 'canne'] },
  { top: 'foglie', high: 'muschio', body: 'body:terra', deco: ['felce', 'ciuffo', 'sassi'] },
  { top: 'tegole', high: 'lastre', body: 'body:roccia', deco: ['sassi', 'canne', 'sassi'] },
  { top: 'muschio', high: 'lastre', body: 'body:roccia', deco: ['felce', 'sassi', 'ninfee'] },
  { top: 'lastre', high: 'roccia', body: 'body:roccia', deco: ['sassi', 'felce', 'sassi'] },
];

/** Island cells: [x, y, height]; drawn back to front. */
const CELLS: [number, number, number][] = [];
for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) CELLS.push([x, y, x <= 1 && y === 0 ? 2 : 1]);

/** Colour wash for the hour of the day (the menu follows the real clock). */
export function moodForHour(h: number): number | null {
  if (h >= 5 && h < 8) return 0xffe0d0; // dawn
  if (h >= 8 && h < 17) return null; // day
  if (h >= 17 && h < 20) return 0xffc890; // sunset
  return 0xd8ccff; // evening, night
}

/**
 * The menu background: water all over, and on the right a small island of the world being played
 * with the player's cat (breed + accessory) dozing next to its bed. The scene drifts slowly; the
 * light follows the hour. Clicking the cat makes it purr.
 */
export class Diorama {
  readonly cat: Phaser.GameObjects.Image;
  private water: Phaser.GameObjects.TileSprite;
  private island: Phaser.GameObjects.Container;
  private time = 0;
  private frame = -1;
  private catPose = 0;

  constructor(
    private scene: Phaser.Scene,
    world: number,
    private skin: string,
    breedSize: number,
    cx: number,
    cy: number,
  ) {
    const { width, height } = scene.scale;
    const w = WORLDS[Math.min(world, WORLDS.length - 1)]!;
    // Water fills the view (in design units; the camera is zoomed by DPR).
    this.water = scene.add.tileSprite(0, 0, width / DPR + 64, height / DPR + 64, waterRectKey(0)).setOrigin(0).setTileScale(1 / DPR).setDepth(-10);

    if (CARTOON)
      for (let i = 0; i < 26; i++) {
        const wave = scene.add.image(((i * 397) % (width / DPR)) + 10, ((i * 151) % (height / DPR)) + 6, ...tex(scene, WAVE)).setDepth(-9);
        scene.tweens.add({ targets: wave, x: wave.x + 9, duration: 2600 + (i % 5) * 300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }

    this.island = scene.add.container(cx, cy).setDepth(-5);
    const parts: Phaser.GameObjects.GameObject[] = [];
    CELLS.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    for (const [x, y, h] of CELLS)
      for (let z = 0; z < h; z++) {
        const top = z === h - 1;
        const kind: BlockKind = top ? (h > 1 ? w.high : w.top) : w.body;
        const p = worldToScreen(x - 2, y - 2, z + 1);
        parts.push(
          scene.add.image(p.x, p.y, ...ensureBlockTexture(scene, kind, (x + y + z) % 3, { L: y === 3 && z === 0, R: x === 4 && z === 0 })).setOrigin(0.5, BLOCK_ORIGIN_Y),
        );
        if (CARTOON && top)
          for (const o of inkOverlays(h, (dx, dy) => CELLS.find((q) => q[0] === x + dx && q[1] === y + dy)?.[2] ?? 0)) {
            const wall = o.kind === 'wall';
            const ref = wall ? ensureWallLine(scene, Math.ceil(o.drop)) : tex(scene, (o.kind === 'rim' ? rimKey : aoKey)(o.edge));
            parts.push(scene.add.image(p.x + (wall ? o.x : 0), p.y + (wall ? o.y : 0), ...ref).setOrigin(0.5, 0));
          }
      }
    flushAtlas(scene);
    // Decorations on the front cells.
    const decoAt = (kind: DecoKind, x: number, y: number) => {
      const p = worldToScreen(x - 2 + 0.5, y - 2 + 0.5, 1);
      parts.push(scene.add.image(p.x, p.y, ...tex(scene, decoKey(kind, (x + y) % 3))).setOrigin(DECO_ANCHOR[0] / DECO_W, DECO_ANCHOR[1] / DECO_H));
    };
    decoAt(w.deco[0]!, 4, 1);
    decoAt(w.deco[1]!, 0, 3);
    decoAt(w.deco[2]!, 3, 3);
    // The cat bed on the raised block, a fish waiting on the grass.
    const bed = worldToScreen(-1.5, -1.5, 2);
    parts.push(scene.add.image(bed.x, bed.y + 8, ...tex(scene, TEX.kennelOpen)).setOrigin(0.5, 1));
    const fish = worldToScreen(1.5, 0.5, 1);
    const fishImg = scene.add.image(fish.x, fish.y - 6, ...tex(scene, TEX.fish));
    parts.push(fishImg);
    scene.tweens.add({ targets: fishImg, y: fish.y - 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    ensureCatTextures(scene, skin);
    const c = worldToScreen(0.5, 0.2, 1);
    this.cat = scene.add
      .image(c.x, c.y, catTextureKey(skin, 'sleep'))
      .setOrigin(0.5, CAT_ORIGIN_Y)
      .setScale(CAT_DISPLAY_SCALE * 2 * breedSize)
      .setInteractive({ useHandCursor: true });
    parts.push(this.cat);
    this.island.add(parts).setScale(1.25);

    // Slow drift: the island and the water move a little, at different speeds (depth).
    scene.tweens.add({ targets: this.island, x: cx - 14, y: cy + 6, duration: 7000, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const tint = moodForHour(new Date().getHours());
    if (tint !== null) scene.add.rectangle(0, 0, width / DPR + 64, height / DPR + 64, tint).setOrigin(0).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(-1);
  }

  update(dt: number): void {
    this.time += dt;
    const f = Math.floor(this.time * 6) % 16;
    if (f !== this.frame) {
      this.frame = f;
      this.water.setTexture(waterRectKey(f));
    }
    this.water.tilePositionX = Math.sin(this.time * 0.15) * 12 * DPR;
    // The cat naps, wakes up, sits for a while, naps again.
    const phase = Math.floor(this.time / 4) % 3;
    if (phase !== this.catPose) {
      this.catPose = phase;
      this.cat.setTexture(catTextureKey(this.skin, phase === 1 ? 'sit' : phase === 2 ? 'idle' : 'sleep', 0, 'front34'));
    }
  }

  /** Purr: hearts float up from the cat. */
  purr(): void {
    const m = this.cat.getWorldTransformMatrix();
    for (let i = 0; i < 4; i++) {
      const heart = this.scene.add
        .text(m.tx + (Math.random() - 0.5) * 30, m.ty - 40, '♥', { fontFamily: 'sans-serif', fontSize: '18px', color: '#ff7a9a', stroke: '#5a1a2a', strokeThickness: 3 })
        .setOrigin(0.5)
        .setDepth(20);
      this.scene.tweens.add({ targets: heart, y: heart.y - 50 - Math.random() * 20, alpha: 0, delay: i * 120, duration: 900, onComplete: () => heart.destroy() });
    }
    this.scene.tweens.add({ targets: this.cat, scaleY: this.cat.scaleY * 0.92, duration: 120, yoyo: true, repeat: 2 });
  }
}
