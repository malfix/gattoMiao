import { WATER_Z } from '../../config';
import { entityDepth } from '../../core/depth';
import { drownAt, type DrownFrame } from '../../core/drown';
import { bubbles, ripple, splash } from '../../render/effects';
import { audio } from '../../systems/AudioSystem';
import { rumble } from '../../systems/haptics';
import type { GameScene } from '../GameScene';

/**
 * The cat fell into the water (core/drown.ts has the timing): runs in simulated time from the
 * scene's fixed step, spawning the splashes, ripples and bubbles; the view follows in render.
 */
export class Drowning {
  private t = 0;
  private nextPaddle = 0;
  private nextRipple = 0;
  private nextBubble = 0;

  constructor(private s: GameScene) {
    const b = s.cat!.body;
    b.z = WATER_Z;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    audio.play('splash');
    rumble('splash');
    const d = this.depth();
    splash(s, b.x, b.y, WATER_Z, d, 1);
    ripple(s, b.x, b.y, WATER_Z, d - 1, 1.4);
  }

  get frame(): DrownFrame {
    return drownAt(this.t);
  }

  get time(): number {
    return this.t;
  }

  private depth(): number {
    const b = this.s.cat!.body;
    return entityDepth(b.x, b.y, WATER_Z, b.r) + 1;
  }

  /** Advances the drowning; true once the cat is under (the life is lost then). */
  step(dt: number): boolean {
    this.t += dt;
    const f = this.frame;
    const b = this.s.cat!.body;
    const d = this.depth();
    if (f.phase === 'struggle') {
      // Splashing everywhere: paw flicks in every direction, faster at first.
      if (this.t >= this.nextPaddle) {
        this.nextPaddle = this.t + 0.07 + 0.06 * f.k + Math.random() * 0.05;
        const a = Math.random() * Math.PI * 2;
        splash(this.s, b.x + Math.cos(a) * 0.25, b.y + Math.sin(a) * 0.25, WATER_Z, d, 0.45 + Math.random() * 0.45 * (1 - f.k));
        audio.play('paddle');
      }
      if (this.t >= this.nextRipple) {
        this.nextRipple = this.t + 0.3;
        ripple(this.s, b.x, b.y, WATER_Z, d - 1, 0.8 + Math.random() * 0.4);
      }
    } else if (f.phase === 'sink' && this.t >= this.nextBubble) {
      this.nextBubble = this.t + 0.12;
      bubbles(this.s, b.x, b.y, WATER_Z, d, 2 + Math.floor(f.k * 3));
      if (Math.random() < 0.6) audio.play('bubble');
    }
    return f.phase === 'done';
  }
}
