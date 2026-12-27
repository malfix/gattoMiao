/** The meow: heard this far (tiles), and not more often than this (seconds). */
export const MEOW_RANGE = 5;
export const MEOW_COOLDOWN = 0.7;
/** Enemies on another storey do not hear it. */
const MEOW_STOREY = 2.5;

export const hearsMeow = (from: { x: number; y: number; z: number }, at: { x: number; y: number; z: number }): boolean =>
  Math.hypot(from.x - at.x, from.y - at.y) <= MEOW_RANGE && Math.abs(from.z - at.z) <= MEOW_STOREY;
