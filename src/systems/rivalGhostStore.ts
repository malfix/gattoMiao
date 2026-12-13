import { parseGhost, serializeGhost } from '../core/ghost';
import type { SharedGhost } from '../core/ghostShare';
import { storage } from './storage';

const KEY = 'gattoMiao.rivalGhost';

/** The friend's ghost to race against (one at a time), in localStorage. */
export const rivalGhostStore = {
  get(): SharedGhost | null {
    try {
      const d = JSON.parse(storage.get(KEY) ?? 'null') as { level: string; name: string; ghost: string } | null;
      const ghost = d ? parseGhost(d.ghost) : null;
      return d && ghost ? { level: d.level, name: d.name, ghost } : null;
    } catch {
      return null;
    }
  },
  set(g: SharedGhost): void {
    storage.set(KEY, JSON.stringify({ level: g.level, name: g.name, ghost: serializeGhost(g.ghost) }));
  },
  clear(): void {
    storage.remove(KEY);
  },
};
