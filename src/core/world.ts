import { box, EPS, intersects, type Box3 } from './aabb';

/**
 * A non-terrain blocking box (breakable, moving platform...).
 * dx/dy/dz = how far it moved during the current step; bodies standing on it are carried by that much.
 */
export interface Solid {
  box: Box3;
  dx: number;
  dy: number;
  dz: number;
}

export function makeSolid(b: Box3): Solid {
  return { box: b, dx: 0, dy: 0, dz: 0 };
}

/** A blocking box found by a query; solid is null for terrain columns. */
export interface Blocker {
  box: Box3;
  solid: Solid | null;
}

/** Terrain heightmap + dynamic solids. Pure data, no rendering. */
export class CollisionWorld {
  readonly solids: Solid[] = [];

  constructor(readonly heights: number[][]) {}

  /** Column height of cell (cx, cy); 0 (void) outside the map. */
  heightAt(cx: number, cy: number): number {
    return this.heights[cy]?.[cx] ?? 0;
  }

  addSolid(s: Solid): Solid {
    this.solids.push(s);
    return s;
  }

  removeSolid(s: Solid): void {
    const i = this.solids.indexOf(s);
    if (i >= 0) this.solids.splice(i, 1);
  }

  /** Every terrain column and solid intersecting region. */
  query(region: Box3): Blocker[] {
    const out: Blocker[] = [];
    const x0 = Math.floor(region.minX + EPS);
    const x1 = Math.floor(region.maxX - EPS);
    const y0 = Math.floor(region.minY + EPS);
    const y1 = Math.floor(region.maxY - EPS);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const h = this.heightAt(cx, cy);
        if (h > 0 && h > region.minZ + EPS) out.push({ box: box(cx, cy, 0, cx + 1, cy + 1, h), solid: null });
      }
    }
    for (const s of this.solids) if (intersects(s.box, region, -EPS)) out.push({ box: s.box, solid: s });
    return out;
  }

  /**
   * Highest walkable surface at or below z under the square footprint (x±r, y±r),
   * or null over a bottomless void. Used for the drop shadow.
   */
  surfaceBelow(x: number, y: number, z: number, r = 0): number | null {
    let best: number | null = null;
    const take = (top: number) => {
      if (top <= z + EPS) best = best === null ? top : Math.max(best, top);
    };
    for (let cy = Math.floor(y - r + EPS); cy <= Math.floor(y + r - EPS); cy++)
      for (let cx = Math.floor(x - r + EPS); cx <= Math.floor(x + r - EPS); cx++) {
        const h = this.heightAt(cx, cy);
        if (h > 0) take(h);
      }
    for (const s of this.solids) {
      const b = s.box;
      if (x + r > b.minX && x - r < b.maxX && y + r > b.minY && y - r < b.maxY) take(b.maxZ);
    }
    return best;
  }
}
