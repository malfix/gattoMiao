/** Quarter turns (clockwise) from the current view to `view`, as the hint the player reads over an unlit bridge. */
export function turnsHint(current: number, view: number): string {
  const n = (((view - current) % 4) + 4) % 4;
  return n === 0 ? '' : n === 1 ? '⟳' : n === 2 ? '⟳⟳' : '⟲';
}

/** What the lit/unlit logic needs of a bridge: its view, and whether it is a shadow bridge. */
export interface BridgeViewDef {
  view: number;
  shadow?: boolean;
}

/**
 * Whether a bridge is solid in a view: a light bridge only in its own view, a shadow bridge
 * (world 5) in every view but that one.
 */
export const bridgeSolidIn = (b: BridgeViewDef, view: number): boolean => (b.shadow ? view !== b.view : view === b.view);

/** Views (bit v = view v) in which a bridge is solid. */
export const bridgeViewMask = (b: BridgeViewDef): number => (b.shadow ? 0b1111 & ~(1 << b.view) : 1 << b.view);

/** The hint over an unlit bridge: the turns to light it (a shadow bridge only needs one, either way). */
export function bridgeHint(current: number, b: BridgeViewDef): string {
  if (b.shadow) return bridgeSolidIn(b, current) ? '' : '⟳';
  return turnsHint(current, b.view);
}
