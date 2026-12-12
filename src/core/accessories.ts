/**
 * Cosmetic accessories worn by the cat (drawn into its textures by render/catArt.ts), unlocked with
 * stars and secret bells. Pure data.
 */
export interface Accessory {
  id: string;
  name: string;
  /** Stars needed (total over all levels). */
  stars?: number;
  /** Secret bells needed. */
  bells?: number;
}

export const ACCESSORIES: readonly Accessory[] = [
  { id: 'none', name: 'Niente' },
  { id: 'collare', name: 'Collare col campanello' },
  { id: 'fiore', name: 'Fiore sull’orecchio', stars: 3 },
  { id: 'fiocco', name: 'Fiocco rosa', stars: 6 },
  { id: 'bandana', name: 'Bandana azzurra', stars: 12 },
  { id: 'cilindro', name: 'Cappello a cilindro', stars: 18 },
  { id: 'corona', name: 'Corona d’oro', bells: 8 },
];

export const accessoryById = (id: string | null | undefined): Accessory => ACCESSORIES.find((a) => a.id === id) ?? ACCESSORIES[0]!;

export const accessoryUnlocked = (a: Accessory, stars: number, bells: number): boolean => stars >= (a.stars ?? 0) && bells >= (a.bells ?? 0);

/** Texture family of a breed wearing an accessory ("rosso", "rosso~fiocco"). */
export const skinOf = (breedId: string, accessoryId: string): string => (accessoryId && accessoryId !== 'none' ? `${breedId}~${accessoryId}` : breedId);

export function parseSkin(skin: string): { breedId: string; accessoryId: string } {
  const [breedId, accessoryId] = skin.split('~');
  return { breedId: breedId!, accessoryId: accessoryId ?? 'none' };
}

/** Longest cat name accepted. */
export const MAX_NAME = 14;

/** Trims and shortens a name typed by the player; empty = no name. */
export const cleanName = (raw: string | null | undefined): string => (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
