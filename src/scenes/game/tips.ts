import { t, type MsgKey } from '../../core/i18n';
import { fillKeyHints } from '../../core/keyBindings';
import { bridgeHint } from '../../core/lightBridges';
import { getViewRotation } from '../../core/iso';
import { keyBindings } from '../../systems/settings';
import { storage } from '../../systems/storage';
import { touchInput, touchLabels } from '../../systems/touchInput';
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
/** Seconds between two tips, so they do not pile up on the screen. */
const TIP_GAP = 6;
/** Seconds spent near an unlit light bridge before the reminder of the turning keys. */
const BRIDGE_STUCK = 10;
/** Seconds between two such reminders. */
const BRIDGE_REPEAT = 25;

export type TipId = 'crumble' | 'lever' | 'wind' | 'ice' | 'mud' | 'cushion' | 'raft' | 'riccio' | 'granchio' | 'rana' | 'boss' | 'grab' | 'lightBridge' | 'box' | 'stomp' | 'bossCorvo' | 'bossGufo' | 'shadowBridge' | 'meow' | 'vase';

/** Per-scene timers of the tips (scene restarts make a fresh object). */
interface TipClock {
  lastTip: number;
  nearUnlit: number;
  lastNudge: number;
}
const clocks = new WeakMap<GameScene, TipClock>();
const clockOf = (s: GameScene): TipClock => {
  let c = clocks.get(s);
  if (!c || s.elapsed < c.lastTip) clocks.set(s, (c = { lastTip: -Infinity, nearUnlit: 0, lastNudge: -Infinity }));
  return c;
};

/** A tip text with the player's own keys (or touch buttons) in place of {rotateLeft} and the like. */
const withKeys = (key: MsgKey, params?: Record<string, string>) => fillKeyHints(t(key, params), keyBindings.get(), touchInput.active ? touchLabels() : undefined);

let seen: Set<string> | null = null;
const seenTips = () => (seen ??= new Set<string>(JSON.parse(storage.get(KEY) ?? '[]') as string[]));

/** Shows a tip unless it was already seen. Returns true if shown. */
export function showTip(s: GameScene, id: TipId): boolean {
  const set = seenTips();
  if (set.has(id)) return false;
  set.add(id);
  storage.set(KEY, JSON.stringify([...set]));
  s.toast(withKeys(`tip.${id}`), 'hint');
  clockOf(s).lastTip = s.elapsed;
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
    ['stomp', () => s.roombas.filter((r) => !r.dead && r.type !== 'gatto').map((r) => [r.x, r.y])],
    ['boss', () => (s.seagull?.kind === 'gabbiano' ? [[s.seagull.boss.cx, s.seagull.boss.cy]] : [])],
    ['bossCorvo', () => (s.seagull?.kind === 'corvo' ? [[s.seagull.boss.cx, s.seagull.boss.cy]] : [])],
    ['bossGufo', () => (s.seagull?.kind === 'gufo' ? [[s.seagull.boss.cx, s.seagull.boss.cy]] : [])],
    ['lightBridge', () => s.lightBridges.filter((b) => !b.def.shadow).flatMap((b) => b.def.cells.map(([x, y]) => [x + 0.5, y + 0.5] as [number, number]))],
    ['shadowBridge', () => s.lightBridges.filter((b) => b.def.shadow).flatMap((b) => b.def.cells.map(([x, y]) => [x + 0.5, y + 0.5] as [number, number]))],
    ['vase', () => s.life!.vases.map((v) => [v.state.x, v.state.y])],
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
export function checkTips(s: GameScene, dt = 1): void {
  if (s.elapsed < QUIET_START || s.isCustom) return;
  const clock = clockOf(s);
  bridgeNudge(s, clock, dt);
  if (s.elapsed - clock.lastTip < TIP_GAP) return;
  const set = seenTips();
  const b = s.cat!.body;
  for (const [id, where] of sources(s)) {
    if (set.has(id)) continue;
    const far = id === 'boss' || id === 'bossCorvo' || id === 'bossGufo' ? 4 : 0;
    if (where().some(([x, y]) => Math.hypot(x - b.x, y - b.y) < NEAR + far)) {
      showTip(s, id);
      return; // one at a time
    }
  }
}

/**
 * A player standing for a while next to an unlit light bridge may not know how to turn the
 * view: remind them of their own keys and which way to turn. Repeats now and then, unlike the
 * one-time tips; stops as soon as the bridge lights up or the cat walks away.
 */
function bridgeNudge(s: GameScene, clock: TipClock, dt: number): void {
  const b = s.cat!.body;
  const view = getViewRotation();
  const near = s.lightBridges.find((lb) => !lb.lit && lb.def.cells.some(([x, y]) => Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) < NEAR));
  if (!near) {
    clock.nearUnlit = 0;
    return;
  }
  clock.nearUnlit += dt;
  if (clock.nearUnlit < BRIDGE_STUCK || s.elapsed - clock.lastNudge < BRIDGE_REPEAT) return;
  clock.lastNudge = s.elapsed;
  clock.lastTip = s.elapsed;
  s.toast(withKeys('tip.bridgeNudge', { turns: bridgeHint(view, near.def) }), 'hint');
}
