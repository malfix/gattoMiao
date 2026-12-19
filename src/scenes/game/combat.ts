import { box, intersects } from '../../core/aabb';
import { scratchHitbox, type CatEvents } from '../../core/cat';
import { entityDepth } from '../../core/depth';
import { t } from '../../core/i18n';
import { defeatBoss } from '../../core/rules';
import { Fish } from '../../entities/Fish';
import { scratchFx, sparkle } from '../../render/effects';
import { audio } from '../../systems/AudioSystem';
import { statsStore } from '../../systems/statsStore';
import { rumble } from '../../systems/haptics';
import type { GameScene } from '../GameScene';

/** Hit-stop after scratching an enemy, seconds: the world freezes briefly to sell the impact. */
const HITSTOP_KILL = 0.07;

/** What the active scratch hits: the dazed boss, levers, crates, enemies. */
export function scratchHits(s: GameScene, ev: CatEvents): void {
  const cat = s.cat!;
  const state = s.state!;
  const view = s.catView!;
    // Scratch vs crates, enemies and levers.
    const hb = scratchHitbox(cat);
    if (hb) {
      const sg = s.seagull;
      if (sg && ev.scratched && sg.vulnerable) {
        const bz = sg.boss;
        if (intersects(hb, box(bz.x - 0.5, bz.y - 0.5, bz.z, bz.x + 0.5, bz.y + 0.5, bz.z + 0.9)) && sg.hit()) {
          audio.play('zap');
          rumble(sg.defeated ? 'bossDown' : 'bossHit');
          s.freeze = HITSTOP_KILL * 2;
          s.shake(160, 0.007);
          if (sg.defeated) {
            audio.play('win');
            s.toast(t('game.bossDown'), 'title');
            if (defeatBoss(state)) {
              audio.play('open');
              s.exit!.open();
            }
          }
        }
      }
      for (const lv of s.levers)
        if (lv.plateTime === null && !lv.pulled && intersects(hb, lv.hitbox) && lv.pull()) {
          audio.play('lever');
          rumble('lever');
          s.shake(250, 0.003);
          s.toast(t('game.lever'));
        }
      if (ev.scratched) scratchFx(s, hb, entityDepth(cat.body.x, cat.body.y, cat.body.z, cat.body.r, 8), view.sprite.flipX);
      for (const br of s.breakables) {
        if (br.broken || !intersects(hb, br.solid.box)) continue;
        br.break();
        audio.play('break');
        statsStore.add('crates');
        rumble('crate');
        s.shake(90, 0.003);
        if (br.def.contains === 'fish') s.fish.push(new Fish(s, br.x, br.y, br.z, true));
      }
      for (const r of s.roombas)
        if (!r.dead && intersects(hb, r.hitbox)) {
          if (!r.vulnerable) {
            if (ev.scratched) {
              r.deflect();
              audio.play('tink');
            }
            continue;
          }
          if (r.lastSwing === cat.scratchId) continue;
          r.lastSwing = cat.scratchId;
          if (!r.hit()) {
            // A rival cat only gets stunned by the first scratch.
            audio.play('hurt');
            rumble('enemyHit', 0.6);
            s.freeze = HITSTOP_KILL;
            continue;
          }
          audio.play('zap');
          statsStore.add('enemies');
          rumble('enemyHit');
          s.freeze = HITSTOP_KILL;
          s.shake(120, 0.005);
          const rp = r.sprite.getCenter();
          sparkle(s, rp.x, rp.y, r.sprite.depth + 1, 0xff8a5a, 12, 34);
        }
    }
}
