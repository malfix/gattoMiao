import type { LevelData } from '../level/schema';
import { storage } from './storage';

const KEY = 'gattoMiao.gallery';
/** Most levels kept (oldest dropped first). */
export const GALLERY_MAX = 40;

/** A level received through a share link, with the player's records on it. */
export interface GalleryEntry {
  id: string;
  code: string;
  name: string;
  level: LevelData;
  added: number;
  bestTime?: number;
  bestFish?: number;
}

function load(): GalleryEntry[] {
  try {
    const d = JSON.parse(storage.get(KEY) ?? '[]') as unknown;
    return Array.isArray(d) ? (d.filter((e) => e && typeof e.id === 'string' && typeof e.code === 'string' && e.level) as GalleryEntry[]) : [];
  } catch {
    return [];
  }
}

let entries = load();
const save = () => storage.set(KEY, JSON.stringify(entries));

/** Shared levels the player has opened, newest first, in localStorage. */
export const galleryStore = {
  list(): readonly GalleryEntry[] {
    return entries;
  },
  get(id: string): GalleryEntry | undefined {
    return entries.find((e) => e.id === id);
  },
  /** Adds a level (or moves an already known one to the top). Returns its entry. */
  add(id: string, code: string, level: LevelData): GalleryEntry {
    const old = entries.find((e) => e.id === id);
    const e: GalleryEntry = old ?? { id, code, name: level.name, level, added: Date.now() };
    entries = [e, ...entries.filter((x) => x.id !== id)].slice(0, GALLERY_MAX);
    save();
    return e;
  },
  remove(id: string): void {
    entries = entries.filter((e) => e.id !== id);
    save();
  },
  /** Records a completion; returns true if the time is a new best. */
  complete(id: string, time: number, fish: number): boolean {
    const e = entries.find((x) => x.id === id);
    if (!e) return false;
    const best = e.bestTime === undefined || time < e.bestTime;
    if (best) e.bestTime = time;
    e.bestFish = Math.max(e.bestFish ?? 0, fish);
    save();
    return best;
  },
};

/** Game level key of a gallery entry. */
export const galleryKey = (id: string) => `gallery:${id}`;
export const galleryIdOf = (levelKey: string): string | null => (levelKey.startsWith('gallery:') ? levelKey.slice(8) : null);

/** Full share link of a code, for this deployment of the game. */
export const shareLink = (code: string): string => `${window.location.origin}${window.location.pathname}#lvl=${code}`;
