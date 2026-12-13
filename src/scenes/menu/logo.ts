import Phaser from 'phaser';
import { tex } from '../../render/outdoorTextures';
import { TEX } from '../../render/placeholders';

/** Rounded, friendly faces first; any bold sans-serif will do. */
export const ROUNDED_FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Verdana", system-ui, sans-serif';

const WORD = 'gattoMiao';

/**
 * The game's logo: "gattoMiao" in round letters that drop in one after the other, cat ears on the
 * "M" and a paw print over the "i". Returns the letters (they wiggle now and then).
 */
export function drawLogo(scene: Phaser.Scene, cx: number, cy: number, size = 60, animate = true): Phaser.GameObjects.Text[] {
  const style = {
    fontFamily: ROUNDED_FONT,
    fontSize: `${size}px`,
    fontStyle: 'bold',
    color: '#ffd27f',
    stroke: '#5a2e10',
    strokeThickness: Math.round(size / 7),
    shadow: { offsetX: 0, offsetY: 4, color: '#1d1a24', blur: 0, fill: true, stroke: true },
  };
  // Lay the letters out with their own widths.
  const letters = [...WORD].map((ch) => scene.add.text(0, 0, ch, style).setOrigin(0.5, 0.8).setDepth(30));
  const gap = -size * 0.04;
  const total = letters.reduce((w, l) => w + l.width + gap, -gap);
  let x = cx - total / 2;
  letters.forEach((l, i) => {
    l.setX(x + l.width / 2).setY(cy);
    if (i >= 5) l.setColor('#ffb066'); // "Miao" a warmer orange
    x += l.width + gap;
  });

  // Cat ears on the M, a paw print over the i.
  const m = letters[5]!;
  const ears = scene.add.graphics().setDepth(29);
  const top = cy - size * 0.78;
  for (const s of [-1, 1]) {
    const ex = m.x + s * m.width * 0.28;
    ears.fillStyle(0x5a2e10, 1).fillTriangle(ex - size * 0.16, top + 4, ex + size * 0.16, top + 4, ex + s * size * 0.06, top - size * 0.3);
    ears.fillStyle(0xffb066, 1).fillTriangle(ex - size * 0.1, top + 1, ex + size * 0.1, top + 1, ex + s * size * 0.05, top - size * 0.2);
    ears.fillStyle(0xff8aa0, 1).fillTriangle(ex - size * 0.045, top, ex + size * 0.045, top, ex + s * size * 0.035, top - size * 0.1);
  }
  const iLetter = letters[6]!;
  const paw = scene.add.image(iLetter.x + size * 0.02, cy - size * 0.95, ...tex(scene, TEX.paw)).setScale(size / 34).setDepth(31);

  if (animate) {
    letters.forEach((l, i) => {
      const y = l.y;
      l.setY(y - 80).setAlpha(0);
      scene.tweens.add({ targets: l, y, alpha: 1, delay: 120 + i * 60, duration: 520, ease: 'Bounce.Out' });
    });
    for (const o of [ears, paw]) {
      o.setAlpha(0);
      scene.tweens.add({ targets: o, alpha: 1, delay: 120 + WORD.length * 60 + 300, duration: 300 });
    }
    // Now and then a letter hops.
    scene.time.addEvent({
      delay: 2600,
      loop: true,
      callback: () => {
        const l = letters[Math.floor(Math.random() * letters.length)]!;
        scene.tweens.add({ targets: l, y: l.y - size * 0.18, duration: 160, yoyo: true, ease: 'Quad.Out' });
      },
    });
  }
  return letters;
}
