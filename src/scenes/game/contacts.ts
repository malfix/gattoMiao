import { KILL_Z } from '../../config';
import { intersects } from '../../core/aabb';
import { entityDepth } from '../../core/depth';
import { t, tn } from '../../core/i18n';
import { worldToScreen } from '../../core/iso';
import { bodyBox } from '../../core/physics';
import { activateCheckpoint, collectFish, tryExit } from '../../core/rules';
import { sparkle } from '../../render/effects';
import { audio } from '../../systems/AudioSystem';
import { statsStore } from '../../systems/statsStore';
import type { GameScene } from '../GameScene';

/** Seconds between two "you need more fish" messages at a closed exit. */
const LOCKED_HINT_COOLDOWN = 2;

/** Everything the cat touches this step: pickups, checkpoints, the exit, things that hurt, the void. */
export function touchContacts(s: GameScene, bossHurt: boolean): void {
  const cat = s.cat!;
  const state = s.state!;
  const b = cat.body;
  const fxDepth = entityDepth(b.x, b.y, b.z, b.r, 6);
    const catBox = bodyBox(cat.body);

    for (const f of s.fish) {
      if (f.collected || !intersects(catBox, f.hitbox)) continue;
      f.collect();
      audio.play('pickup');
      statsStore.add('fish');
      sparkle(s, f.sprite.x, f.sprite.y, f.sprite.depth + 1, 0x9fe8ff);
      if (collectFish(state)) {
        audio.play('open');
        s.exit!.open();
        s.toast(t('game.exitOpen'));
      }
    }

    if (s.bell && !s.bell.collected && intersects(catBox, s.bell.hitbox)) {
      s.bell.collect();
      audio.play('bell');
      sparkle(s, s.bell.sprite.x, s.bell.sprite.y, s.bell.sprite.depth + 1, 0xffd24a, 16, 40);
      s.toast(t('game.bell'));
    }

    for (const cp of s.checkpoints) {
      if (!intersects(catBox, cp.hitbox)) continue;
      if (activateCheckpoint(state, cp.id, { x: cp.x, y: cp.y, z: cp.z })) {
        for (const other of s.checkpoints) if (other !== cp) other.deactivate();
        cp.activate();
        audio.play('checkpoint');
        const cpp = worldToScreen(cp.x, cp.y, cp.z);
        sparkle(s, cpp.x, cpp.y - 6, fxDepth + 1, 0x9ff59f, 14, 36);
        s.toast(t('game.checkpoint'));
      }
    }

    if (intersects(catBox, s.exit!.hitbox)) {
      if (tryExit(state, s.run)) s.completeLevel();
      else if (!state.complete && s.lockedHintCooldown === 0) {
        const missing = state.required - state.fish;
        s.toast(tn('game.needFish', missing));
        s.lockedHintCooldown = LOCKED_HINT_COOLDOWN;
      }
    }

    if (bossHurt || s.roombas.some((r) => !r.dead && intersects(catBox, r.hitbox))) s.hurt();
    else if (s.hazards.some((h) => intersects(catBox, h.hitbox))) s.hurt();

    if (cat.body.z < KILL_Z) s.hurt(true);
}
