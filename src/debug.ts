import type { GameScene } from './scenes/GameScene';

/** Test/debug hooks, installed only with ?debug=1. */
export const DEBUG = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

export function installDebug(scene: GameScene): void {
  if (!DEBUG) return;
  (window as unknown as { __gatto: unknown }).__gatto = {
    cat: () => {
      const b = scene.cat!.body;
      return { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, grounded: b.grounded };
    },
    teleport: (x: number, y: number, z: number) => scene.teleport(x, y, z),
    scene,
  };
}
