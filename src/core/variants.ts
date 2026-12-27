import type { LevelData } from '../level/schema';

/**
 * Variants of the shipped levels, unlocked with stars once the level is completed:
 * - notte: dark, only a pool of light around the cat;
 * - specchio: the level mirrored left-right;
 * - cronometro: the target time becomes a hard limit;
 * - difficile: no checkpoints (every hit sends the cat back to the start) and enemies, moving
 *   cushions and rafts 1.5× faster.
 * A variant is played under the key "<level>@<variant>" (own records and ghost; not counted for
 * stars, bells or unlocking).
 */
export const VARIANTS = [
  { id: 'notte', stars: 6 },
  { id: 'specchio', stars: 12 },
  { id: 'cronometro', stars: 18 },
  { id: 'difficile', stars: 24 },
] as const;

/** Speed of enemies, rafts and moving mushrooms in the hard variant. */
export const HARD_SPEED = 1.5;
export type VariantId = (typeof VARIANTS)[number]['id'];

export const variantKey = (base: string, v: VariantId | null): string => (v ? `${base}@${v}` : base);

export function splitKey(key: string): { base: string; variant: VariantId | null } {
  const [base, v] = key.split('@');
  return { base: base!, variant: VARIANTS.some((x) => x.id === v) ? (v as VariantId) : null };
}

export const variantUnlocked = (v: VariantId, stars: number, baseCompleted: boolean): boolean =>
  baseCompleted && stars >= VARIANTS.find((x) => x.id === v)!.stars;

/** The level mirrored left-right (x → width - 1 - x), every entity, path and wind included. */
export function mirrorLevel(raw: LevelData): LevelData {
  const W = raw.heights[0]?.length ?? 0;
  const mx = (x: number) => W - 1 - x;
  const pt = <T extends { x: number }>(p: T): T => ({ ...p, x: mx(p.x) });
  const cell = ([x, y]: [number, number]): [number, number] => [mx(x), y];
  const out: LevelData = {
    ...raw,
    heights: raw.heights.map((r) => [...r].reverse()),
    tiles: raw.tiles ? raw.tiles.map((r) => [...r].reverse()) : raw.tiles,
    spawn: pt(raw.spawn),
    exit: pt(raw.exit),
  };
  if (raw.fish) out.fish = raw.fish.map(pt);
  if (raw.checkpoints) out.checkpoints = raw.checkpoints.map(pt);
  if (raw.breakables) out.breakables = raw.breakables.map(pt);
  if (raw.hazards) out.hazards = raw.hazards.map(pt);
  if (raw.cushions) out.cushions = raw.cushions.map(pt);
  if (raw.crumbles) out.crumbles = raw.crumbles.map(pt);
  if (raw.bell) out.bell = pt(raw.bell);
  if (raw.boss) out.boss = pt(raw.boss);
  if (raw.enemies) out.enemies = raw.enemies.map((e) => ({ ...e, path: e.path.map(cell) }));
  // A platform's path is its min corner: the mirrored slab starts w cells further left.
  if (raw.platforms) out.platforms = raw.platforms.map((p) => ({ ...p, path: p.path.map(([x, y]) => [W - x - p.w, y] as [number, number]) }));
  if (raw.switches)
    out.switches = raw.switches.map((s) => {
      const m = { ...s, x: mx(s.x) };
      if (s.bridge) m.bridge = s.bridge.map(cell);
      if (s.gate) m.gate = s.gate.map(cell);
      return m;
    });
  if (raw.movingCushions) out.movingCushions = raw.movingCushions.map((m) => ({ ...m, path: m.path.map(cell) }));
  if (raw.plates)
    out.plates = raw.plates.map((s) => {
      const m = { ...s, x: mx(s.x) };
      if (s.bridge) m.bridge = s.bridge.map(cell);
      if (s.gate) m.gate = s.gate.map(cell);
      return m;
    });
  if (raw.ropes) out.ropes = raw.ropes.map((r) => ({ ...r, from: cell(r.from), to: cell(r.to) }));
  if (raw.winds) out.winds = raw.winds.map((w) => ({ ...w, x: W - w.x - w.w, dx: -w.dx }));
  // Mirrored, a clockwise turn becomes a counter-clockwise one: view v → (4 − v) mod 4.
  if (raw.lightBridges) out.lightBridges = raw.lightBridges.map((b) => ({ ...b, cells: b.cells.map(cell), view: (4 - b.view) % 4 }));
  if (raw.boxes) out.boxes = raw.boxes.map((b) => ({ a: cell(b.a), b: cell(b.b) }));
  if (raw.vases) out.vases = raw.vases.map(pt);
  if (raw.powers) out.powers = raw.powers.map((p) => (p.cells ? { ...pt(p), cells: p.cells.map(cell) } : pt(p)));
  if (raw.friend) out.friend = raw.friend.at ? { ...pt(raw.friend), at: cell(raw.friend.at) } : pt(raw.friend);
  return out;
}

/** The hard variant of a level: no checkpoints, enemies and moving things 1.5× faster. */
export function hardLevel(raw: LevelData): LevelData {
  const out: LevelData = { ...raw, checkpoints: [] };
  if (raw.enemies) out.enemies = raw.enemies.map((e) => ({ ...e, speed: e.speed * HARD_SPEED }));
  if (raw.platforms) out.platforms = raw.platforms.map((p) => ({ ...p, speed: p.speed * HARD_SPEED }));
  if (raw.movingCushions) out.movingCushions = raw.movingCushions.map((m) => ({ ...m, speed: m.speed * HARD_SPEED }));
  return out;
}

/** The level data a variant plays (the shipped data for null and the variants that keep it). */
export function variantLevel(raw: LevelData, v: VariantId | null): LevelData {
  return v === 'specchio' ? mirrorLevel(raw) : v === 'difficile' ? hardLevel(raw) : raw;
}
