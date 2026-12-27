import { FRIEND_IDS, isFriendId, type FriendId } from '../core/friends';
import { storage } from './storage';

const KEY = 'gattoMiao.friends';
const load = (): FriendId[] => {
  try {
    const d = JSON.parse(storage.get(KEY) ?? '[]') as unknown;
    return Array.isArray(d) ? [...new Set(d.filter(isFriendId))] : [];
  } catch {
    return [];
  }
};
let met = load();

/** The cats invited to the moon party, saved as soon as they say yes. */
export const friendStore = {
  has: (id: FriendId): boolean => met.includes(id),
  /** False if already there. */
  add(id: FriendId): boolean {
    if (met.includes(id)) return false;
    met = [...met, id];
    storage.set(KEY, JSON.stringify(met));
    return true;
  },
  count: (): number => met.length,
  total: FRIEND_IDS.length,
};
