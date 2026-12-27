import { KILL_Z, LEVELS, STEP } from '../../config';
import { PRINTS_PER_LEVEL } from '../../core/prints';
import { touchesWater } from '../../core/drown';
import { printStore } from '../../systems/printStore';
import { TIDE_DANGER, TIDE_FLOODS } from '../../core/mechanics';
import { intersects } from '../../core/aabb';
import { entityDepth } from '../../core/depth';
import { t, tn } from '../../core/i18n';
import { worldToScreen } from '../../core/iso';
import { bodyBox } from '../../core/physics';
import { activateCheckpoint, collectFish, tryExit } from '../../core/rules';
import { sparkle } from '../../render/effects';
import { audio } from '../../systems/AudioSystem';
import { statsStore } from '../../systems/statsStore';
import { rumble } from '../../systems/haptics';
import type { GameScene } from '../GameScene';

/** Seconds between two "you need more fish" messages at a closed exit. */
const LOCKED_HINT_COOLDOWN = 2;

/** Everything the cat touches this step: pickups, checkpoints, the exit, things that hurt, the void. */
export function touchContacts(s: GameScene, bossHurt: boolean): void {
  const cat = s.cat!;
  const state = s.state!;
  const b = cat.body;
  const fxDepth = entityDepth(b.x, b.y, b.z, b.r, 6);
  const footBox = bodyBox(b);

  // Pressure plates: pressed by standing on them; they count down and reset by themselves.
  for (const lv of s.levers) {
    if (lv.plateTime === null) continue;
    if (b.grounded && intersects(footBox, lv.hitbox) && lv.pull()) {
      audio.play('lever');
      s.toast(t('game.plate', { n: lv.plateTime }));
    }
    const e = lv.update(STEP, footBox);
    if (e === 'tick') audio.play('tick');
    else if (e === 'reset') audio.play('crack');
  }

  // Tide: the low ground is under water.
  if (s.tide && s.tide.level >= TIDE_DANGER && !b.ground && b.z <= TIDE_FLOODS + 0.2 && s.world!.heightAt(Math.floor(b.x), Math.floor(b.y)) === TIDE_FLOODS) {
    s.hurt();
    return;
  }
    const catBox = bodyBox(cat.body);

    for (const f of s.fish) {
      if (f.collected || !intersects(catBox, f.hitbox)) continue;
      f.collect();
      audio.play('pickup');
      statsStore.add('fish');
      rumble('fish');
      sparkle(s, f.sprite.x, f.sprite.y, f.sprite.depth + 1, 0x9fe8ff);
      if (collectFish(state)) {
        audio.play('open');
        s.exit!.open();
        rumble('exitOpen');
        s.toast(t('game.exitOpen'));
      }
    }

    for (const pr of s.prints) {
    if (pr.collected || !intersects(catBox, pr.hitbox)) continue;
    pr.collect();
    printStore.add(s.levelKey, pr.index);
    rumble('bell');
    audio.play('checkpoint');
    sparkle(s, pr.sprite.x, pr.sprite.y, pr.sprite.depth + 1, 0xffcf4a, 12, 30);
    s.toast(t('game.paw', { n: printStore.count(), total: LEVELS.length * PRINTS_PER_LEVEL }));
  }

  if (s.bell && !s.bell.collected && intersects(catBox, s.bell.hitbox)) {
      s.bell.collect();
      audio.play('bell');
      rumble('bell');
      sparkle(s, s.bell.sprite.x, s.bell.sprite.y, s.bell.sprite.depth + 1, 0xffd24a, 16, 40);
      s.toast(t('game.bell'));
    }

    for (const cp of s.checkpoints) {
      if (!intersects(catBox, cp.hitbox)) continue;
      if (activateCheckpoint(state, cp.id, { x: cp.x, y: cp.y, z: cp.z })) {
        for (const other of s.checkpoints) if (other !== cp) other.deactivate();
        cp.activate();
        audio.play('checkpoint');
        rumble('checkpoint');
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

    if (bossHurt || !s.life!.unseen && s.roombas.some((r) => r.harmful && intersects(catBox, r.hitbox))) s.hurt();
    else if (s.hazards.some((h) => intersects(catBox, h.hitbox))) s.hurt();

    const cell = s.world!.heightAt(Math.floor(b.x), Math.floor(b.y));
    if (!b.grounded && touchesWater(b.z, b.vz, cell, s.world!.surfaceBelow(b.x, b.y, b.z + 0.05))) s.startDrowning();
    else if (cat.body.z < KILL_Z) s.hurt(true);
}
