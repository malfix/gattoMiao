import type { CatEvents } from '../../core/cat';
import { entityDepth } from '../../core/depth';
import { dust, ring } from '../../render/effects';
import { audio } from '../../systems/AudioSystem';
import { statsStore } from '../../systems/statsStore';
import type { GameScene } from '../GameScene';
import { showTip } from './tips';
import { rumble } from '../../systems/haptics';

/** Sounds, dust and rings for what the cat did this step. */
export function catFeedback(s: GameScene, ev: CatEvents): void {
  const cat = s.cat!;
    if (ev.jumped) {
      audio.play(ev.jumped === 1 ? 'jump' : 'doubleJump');
      statsStore.add('jumps');
    }
    if (ev.jumped === 2) rumble('doubleJump');
    if (ev.dashed) {
      audio.play('dash');
      rumble('dash');
    }
    if (ev.grabbed) {
    showTip(s, 'grab');
    s.catView!.grab();
      audio.play('grab');
      rumble('grab');
      dust(s, cat.body.x, cat.body.y, cat.body.z, entityDepth(cat.body.x, cat.body.y, cat.body.z, cat.body.r, 6), 0.3);
    }
    const b = cat.body;
    const fxDepth = entityDepth(b.x, b.y, b.z, b.r, 6);
    if (ev.jumped === 1) dust(s, b.x, b.y, b.z, fxDepth, 0.35);
    if (ev.jumped === 2) ring(s, b.x, b.y, b.z, fxDepth);
    if (ev.dashed && b.grounded) dust(s, b.x - cat.facingX * 0.3, b.y - cat.facingY * 0.3, b.z, fxDepth, 0.5);
    if (ev.scratched) audio.play('scratch');
}
