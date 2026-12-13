import type { GameScene } from './scenes/GameScene';

/** Test/debug hooks, installed only with ?debug=1. */
export const DEBUG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');
/**
 * ?debug=1&freeze: a still picture for visual tests: no water animation, no tweens, no iris,
 * no cat animation, no HUD (pair with clock=manual so nothing simulates either).
 */
export const FROZEN = DEBUG && new URLSearchParams(window.location.search).has('freeze');

export function installDebug(scene: GameScene): void {
  if (!DEBUG) return;
  // ?debug=1&clock=manual: physics only advances through __gatto.advance() (deterministic tests).
  scene.manualClock = new URLSearchParams(window.location.search).get('clock') === 'manual';
  (window as unknown as { __gatto: unknown }).__gatto = {
    advance: (seconds: number) => scene.advance(seconds),
    /** Advances in small slices until `grounded`, at most `max` seconds. Returns simulated seconds. */
    settle: (max = 3) => {
      let t = 0;
      while (t < max && !(scene.cat!.body.grounded && t > 0)) {
        scene.advance(1 / 60);
        t += 1 / 60;
      }
      return t;
    },
    cat: () => {
      const b = scene.cat!.body;
      return { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, grounded: b.grounded };
    },
    teleport: (x: number, y: number, z: number) => scene.teleport(x, y, z),
    scene,
  };
}
