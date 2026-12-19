/** Quarter turns (clockwise) from the current view to `view`, as the hint the player reads over an unlit bridge. */
export function turnsHint(current: number, view: number): string {
  const n = (((view - current) % 4) + 4) % 4;
  return n === 0 ? '' : n === 1 ? '⟳' : n === 2 ? '⟳⟳' : '⟲';
}
