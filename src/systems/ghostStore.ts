import { parseGhost, serializeGhost, type Ghost } from '../core/ghost';
import { storage } from './storage';

const key = (level: string) => `gattoMiao.ghost.${level}`;

/** Best-run ghosts per level, in localStorage. */
export const ghostStore = {
  get(level: string): Ghost | null {
    return parseGhost(storage.get(key(level)));
  },
  /** Saves the ghost if it is faster than the stored one. Returns true if saved. */
  offer(level: string, g: Ghost): boolean {
    const old = this.get(level);
    if (old && old.time <= g.time) return false;
    storage.set(key(level), serializeGhost(g));
    return true;
  },
  clear(level: string): void {
    storage.remove(key(level));
  },
};
