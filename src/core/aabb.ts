/** Axis-aligned box in world units. z is up. */
export interface Box3 {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export const EPS = 1e-4;

export function box(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): Box3 {
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

/** Strict intersection (touching faces do not count). */
export function intersects(a: Box3, b: Box3, eps = EPS): boolean {
  return (
    a.minX < b.maxX - eps &&
    a.maxX > b.minX + eps &&
    a.minY < b.maxY - eps &&
    a.maxY > b.minY + eps &&
    a.minZ < b.maxZ - eps &&
    a.maxZ > b.minZ + eps
  );
}

export function translate(b: Box3, dx: number, dy: number, dz: number): Box3 {
  return box(b.minX + dx, b.minY + dy, b.minZ + dz, b.maxX + dx, b.maxY + dy, b.maxZ + dz);
}

export function union(a: Box3, b: Box3): Box3 {
  return box(
    Math.min(a.minX, b.minX),
    Math.min(a.minY, b.minY),
    Math.min(a.minZ, b.minZ),
    Math.max(a.maxX, b.maxX),
    Math.max(a.maxY, b.maxY),
    Math.max(a.maxZ, b.maxZ),
  );
}
