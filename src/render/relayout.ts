import Phaser from 'phaser';
import { worldToScreen, type ScreenPoint } from '../core/iso';

type Placed = Phaser.GameObjects.GameObject & { x: number; y: number; setDepth(d: number): unknown };

interface Pin {
  obj: Placed;
  x: number;
  y: number;
  z: number;
  /** Screen position of the anchor when last placed. */
  at: ScreenPoint;
  depth?: () => number;
  moved?: (dx: number, dy: number) => void;
}

interface Registry {
  pins: Pin[];
  hooks: (() => void)[];
}

const registries = new WeakMap<Phaser.Scene, Registry>();

function registry(scene: Phaser.Scene): Registry {
  let r = registries.get(scene);
  if (!r) {
    r = { pins: [], hooks: [] };
    registries.set(scene, r);
    // A restarted scene is the same object: forget what the previous run placed.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => registries.delete(scene));
  }
  return r;
}

export interface PinOptions {
  /** Depth to set after a relayout (static depths depend on the view rotation). */
  depth?: () => number;
  /** Called with the screen shift after a relayout (for code that keeps screen positions around). */
  moved?: (dx: number, dy: number) => void;
}

/**
 * Remembers that `obj` was placed on screen from world point (x, y, z) (plus any fixed screen
 * offset already applied): when the view turns, relayout() moves it, and its position tweens,
 * by the shift of that point. For objects placed once (dynamic ones re-project every frame).
 */
export function pin<T extends Placed>(scene: Phaser.Scene, obj: T, x: number, y: number, z: number, opts: PinOptions = {}): T {
  registry(scene).pins.push({ obj, x, y, z, at: worldToScreen(x, y, z), ...opts });
  return obj;
}

/** Runs `fn` after every relayout (for drawings that must be redrawn, not just moved). */
export function onRelayout(scene: Phaser.Scene, fn: () => void): void {
  registry(scene).hooks.push(fn);
}

/**
 * Shifts the running x / y tweens of `obj` by (dx, dy), so a bobbing pickup keeps bobbing
 * around its new spot. End values are re-read on every repeat, hence the wrapped getter.
 */
function shiftTweens(scene: Phaser.Scene, obj: Placed, dx: number, dy: number): void {
  for (const tween of scene.tweens.getTweensOf(obj)) {
    for (const td of tween.data as unknown as Phaser.Tweens.TweenData[]) {
      if (tween.targets[td.targetIndex] !== obj) continue;
      const d = td.key === 'x' ? dx : td.key === 'y' ? dy : 0;
      if (d === 0) continue;
      td.start += d;
      td.end += d;
      td.current += d;
      td.previous += d;
      const getEnd = td.getEndValue;
      td.getEndValue = (...args: Parameters<typeof getEnd>) => getEnd(...args) + d;
    }
  }
}

/** Moves every pinned object of `scene` to where the current view rotation projects it. */
export function relayout(scene: Phaser.Scene): void {
  const r = registries.get(scene);
  if (!r) return;
  r.pins = r.pins.filter((p) => p.obj.scene); // destroyed objects have no scene
  for (const p of r.pins) {
    const at = worldToScreen(p.x, p.y, p.z);
    const dx = at.x - p.at.x;
    const dy = at.y - p.at.y;
    p.at = at;
    p.obj.x += dx;
    p.obj.y += dy;
    shiftTweens(scene, p.obj, dx, dy);
    if (p.depth) p.obj.setDepth(p.depth());
    p.moved?.(dx, dy);
  }
  for (const fn of r.hooks) fn();
}
