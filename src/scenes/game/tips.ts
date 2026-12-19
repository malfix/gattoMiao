import { t } from '../../core/i18n';
import { storage } from '../../systems/storage';
import type { GameScene } from '../GameScene';

/**
 * Contextual tips: the first time the cat comes near a mechanic (planks, a lever, wind, ice, a
 * curled hedgehog...), a hint explains it. Each tip shows once per player (localStorage).
 */
const KEY = 'gattoMiao.tips';
/** Distance in tiles at which a mechanic counts as "near". */
const NEAR = 2.5;
/** No tips during the level's own opening hints. */
const QUIET_START = 5;

export type TipId = 'crumble' | 'lever' | 'wind' | 'ice' | 'mud' | 'cushion' | 'raft' | 'riccio' | 'granchio' | 'rana' | 'boss' | 'grab' | 'lightBridge' | 'box';

let seen: Set<string> | null = null;
const seenTips = () => (seen ??= new Set<string>(JSON.parse(storage.get(KEY) ?? '[]') as string[]));

/** Shows a tip unless it was already seen. Returns true if shown. */
export function showTip(s: GameScene, id: TipId): boolean {
  const set = seenTips();
  if (set.has(id)) return false;
  set.add(id);
  storage.set(KEY, JSON.stringify([...set]));
  s.toast(t(`tip.${id}`), 'hint');
  return true;
}

/** Positions of each mechanic in the scene (cell centres or entity positions). */
function sources(s: GameScene): [TipId, () => [number, number][]][] {
  const level = s.level!;
  return [
    ['crumble', () => s.crumbles.map((c) => [c.solid.box.minX + 0.5, c.solid.box.minY + 0.5])],
    ['lever', () => s.levers.map((l) => [l.def.x + 0.5, l.def.y + 0.5])],
    ['wind', () => s.winds.flatMap((w) => [[w.def.x + w.def.w / 2, w.def.y + w.def.d / 2]] as [number, number][])],
    ['cushion', () => s.cushions.map((c) => [(c.box.minX + c.box.maxX) / 2, (c.box.minY + c.box.maxY) / 2])],
    ['raft', () => s.platforms.map((p) => [(p.solid.box.minX + p.solid.box.maxX) / 2, (p.solid.box.minY + p.solid.box.maxY) / 2])],
    ['riccio', () => s.roombas.filter((r) => r.type === 'riccio' && !r.dead).map((r) => [r.x, r.y])],
    ['granchio', () => s.roombas.filter((r) => r.type === 'granchio' && !r.dead).map((r) => [r.x, r.y])],
    ['rana', () => s.roombas.filter((r) => r.type === 'rana' && !r.dead).map((r) => [r.x, r.y])],
    ['boss', () => (s.seagull ? [[s.seagull.boss.cx, s.seagull.boss.cy]] : [])],
    ['lightBridge', () => s.lightBridges.flatMap((b) => b.def.cells.map(([x, y]) => [x + 0.5, y + 0.5] as [number, number]))],
    ['box', () => s.cardBoxes.flatMap(([a, b]) => [[a.x + 0.5, a.y + 0.5], [b.x + 0.5, b.y + 0.5]] as [number, number][])],
    ['ice', () => materialCells(level.materials, 'ghiaccio')],
    ['mud', () => materialCells(level.materials, 'fango')],
  ];
}

function materialCells(m: string[][], kind: string): [number, number][] {
  const out: [number, number][] = [];
  m.forEach((row, y) => row.forEach((k, x) => k === kind && out.push([x + 0.5, y + 0.5])));
  return out;
}

/** Checks the cat's surroundings; call a few times per second while playing. */
export function checkTips(s: GameScene): void {
  if (s.elapsed < QUIET_START || s.isCustom) return;
  const set = seenTips();
  const b = s.cat!.body;
  for (const [id, where] of sources(s)) {
    if (set.has(id)) continue;
    if (where().some(([x, y]) => Math.hypot(x - b.x, y - b.y) < NEAR + (id === 'boss' ? 4 : 0))) {
      showTip(s, id);
      return; // one at a time
    }
  }
}
