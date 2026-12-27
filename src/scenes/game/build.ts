import { isExitOpen } from '../../core/rules';
import { Bell } from '../../entities/Bell';
import { Breakable } from '../../entities/Breakable';
import { Checkpoint } from '../../entities/Checkpoint';
import { Crumble } from '../../entities/Crumble';
import { Cushion } from '../../entities/Cushion';
import { Exit } from '../../entities/Exit';
import { Fish } from '../../entities/Fish';
import { Hazard } from '../../entities/Hazard';
import { Lever } from '../../entities/Lever';
import { MovingCushion } from '../../entities/MovingCushion';
import { Tide } from '../../entities/Tide';
import { Rope } from '../../entities/Rope';
import { MovingPlatform } from '../../entities/MovingPlatform';
import { Roomba } from '../../entities/Roomba';
import { Seagull } from '../../entities/Seagull';
import { Wind } from '../../entities/Wind';
import { LightBridge } from '../../entities/LightBridge';
import { BOX_TAPE, CardBox } from '../../entities/CardBox';
import { makeBoxPairs } from '../../core/boxes';
import { heightAt, type Level } from '../../level/loader';
import type { GameScene } from '../GameScene';
import { Life } from './life';

/** Creates every level entity of the scene's level (everything but the cat). */
export function buildEntities(s: GameScene, level: Level): void {
  const world = s.world!;
  const state = s.state!;
    if (level.boss) s.seagull = new Seagull(s, level.boss.x + 0.5, level.boss.y + 0.5, level.boss.radius, heightAt(level, level.boss.x, level.boss.y), level.boss.kind);

    for (const f of level.fish) {
      const c = s.cellTop(f);
      s.fish.push(new Fish(s, c.x, c.y, f.z ?? c.z));
    }
    for (const d of level.breakables) s.breakables.push(new Breakable(s, world, d, heightAt(level, d.x, d.y)));
    level.checkpoints.forEach((p, i) => {
      const c = s.cellTop(p);
      s.checkpoints.push(new Checkpoint(s, i, c.x, c.y, c.z));
    });
    for (const h of level.hazards) s.hazards.push(new Hazard(s, h.type, h.x, h.y, heightAt(level, h.x, h.y), level.materials[h.y]![h.x]!));
    for (const d of level.platforms) s.platforms.push(new MovingPlatform(s, world, d));
    for (const d of level.enemies) s.roombas.push(new Roomba(s, world, d));
    for (const p of level.cushions) {
      const c = s.cellTop(p);
      s.cushions.push(new Cushion(s, p.x, p.y, c.z));
    }
    s.cushionBoxes = s.cushions.map((c) => c.box);
    for (const c of level.crumbles) s.crumbles.push(new Crumble(s, world, c.x, c.y, c.z ?? heightAt(level, c.x, c.y)));
    for (const d of level.switches) s.levers.push(new Lever(s, world, d, heightAt(level, d.x, d.y)));
  for (const d of level.plates) s.levers.push(new Lever(s, world, d, heightAt(level, d.x, d.y), d.time));
  for (const d of level.movingCushions) {
    const [x, y] = d.path[0]!;
    s.cushions.push(new MovingCushion(s, d, heightAt(level, x, y)));
  }
  if (level.tide) s.tide = new Tide(s, level, level.tide);
  for (const r of level.ropes) new Rope(s, world, r);
  for (const d of level.lightBridges) s.lightBridges.push(new LightBridge(s, world, d));
  s.boxPairs = makeBoxPairs(level.boxes, (x, y) => heightAt(level, x, y));
  level.boxes.forEach((d, i) => {
    const tape = BOX_TAPE[i % BOX_TAPE.length]!;
    s.cardBoxes.push([new CardBox(s, d.a[0], d.a[1], heightAt(level, d.a[0], d.a[1]), tape), new CardBox(s, d.b[0], d.b[1], heightAt(level, d.b[0], d.b[1]), tape)]);
  });
    if (level.bell && !s.variant) {
      const c = s.cellTop(level.bell);
      s.bell = new Bell(s, c.x, c.y, level.bell.z ?? c.z);
    }
    for (const w of level.winds) s.winds.push(new Wind(s, w, (x, y) => world.surfaceBelow(x, y, 99) ?? 0));
    s.life = new Life(s, level);
    const e = s.cellTop(level.exit);
    s.exit = new Exit(s, e.x, e.y, e.z, isExitOpen(state));

}
