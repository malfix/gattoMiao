import type { FriendDef } from '../level/schema';
import { skinOf } from './accessories';

/**
 * The cats to meet, one in some of the levels (`friend` in the level file), and the story that ties
 * them: tonight is the moon party on the temple roof, but the wind took the invitations, so the player
 * invites everyone in person. Each friend asks for one small thing, then promises to come. Pure data;
 * the words are in core/i18n.ts (`friend.<id>.*`).
 */
export const FRIEND_IDS = ['miele', 'biscotto', 'castagna', 'goccia', 'ombretta', 'tegola', 'scatolo', 'lilla', 'cenere', 'zefiro'] as const;
export type FriendId = (typeof FRIEND_IDS)[number];
export const isFriendId = (v: unknown): v is FriendId => (FRIEND_IDS as readonly unknown[]).includes(v);

export interface FriendInfo {
  /** Texture family (core/accessories.ts). */
  skin: string;
  /** Level where the friend lives. */
  level: string;
}

/** In the order the player meets them. */
export const FRIENDS: Record<FriendId, FriendInfo> = {
  miele: { skin: skinOf('mainecoon', 'fiore'), level: 'level1' },
  biscotto: { skin: skinOf('bengala', 'bandana'), level: 'level4' },
  castagna: { skin: skinOf('calico', 'none'), level: 'level10' },
  goccia: { skin: skinOf('certosino', 'collare'), level: 'level16' },
  ombretta: { skin: skinOf('tuxedo', 'cilindro'), level: 'level22' },
  tegola: { skin: skinOf('argento', 'fiocco'), level: 'level26' },
  scatolo: { skin: skinOf('siamese', 'none'), level: 'level29' },
  lilla: { skin: skinOf('persiano', 'fiore'), level: 'level33' },
  cenere: { skin: skinOf('scottish', 'none'), level: 'level37' },
  zefiro: { skin: skinOf('bianco', 'collare'), level: 'level41' },
};

/** Distance (tiles) at which a friend speaks to the cat. */
export const TALK_RANGE = 2.2;

/** What the player has done so far for the friend of the level. */
export interface Favour {
  /** Meowed close enough to be heard. */
  called: boolean;
  /** Carries the lost thing. */
  item: boolean;
  /** Enemies knocked out in this level. */
  knocked: number;
}

/** Has the request been met? */
export function favourDone(def: Pick<FriendDef, 'want' | 'n'>, f: Favour): boolean {
  if (def.want === 'miao') return f.called;
  if (def.want === 'oggetto') return f.item;
  return f.knocked >= (def.n ?? 1);
}
