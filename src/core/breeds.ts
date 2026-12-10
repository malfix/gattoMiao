/**
 * Cat breeds: pure data describing how the cat is drawn. The renderer (render/catArt.ts) turns a
 * breed + pose into a texture; nothing here depends on Phaser.
 */

export type CoatPattern =
  /** Single colour (plus optional lighter belly). */
  | 'solid'
  /** Darker stripes on back, head and tail. */
  | 'tabby'
  /** Pale body, dark face mask, ears, legs and tail (Siamese). */
  | 'points'
  /** Dark body with white chest, muzzle and paws. */
  | 'tuxedo'
  /** White base with orange and black patches. */
  | 'calico';

export type EarShape = 'normal' | 'big' | 'tufted' | 'folded';
export type TailShape = 'thin' | 'fluffy' | 'short';

export interface Breed {
  id: string;
  name: string;
  /** One line shown in the selection screen. */
  blurb: string;
  fur: number;
  /** Stripes, points, outline of the legs on the far side. */
  dark: number;
  /** Belly, muzzle, paws (tuxedo/calico white). */
  light: number;
  /** Secondary patch colour (calico). */
  patch: number;
  eye: number;
  nose: number;
  pattern: CoatPattern;
  ears: EarShape;
  tail: TailShape;
  /** Long fur: fluffier silhouette (ruff around the neck, puffier body). */
  longFur: boolean;
  /** Body size multiplier for the drawing only (collision is the same for every breed). */
  size: number;
}

export const BREEDS: readonly Breed[] = [
  {
    id: 'rosso',
    name: 'Rosso tigrato',
    blurb: 'Il classico gatto di casa: arancione, a strisce, sempre affamato.',
    fur: 0xf0a040,
    dark: 0xb86a20,
    light: 0xffd9a0,
    patch: 0xb86a20,
    eye: 0x7fc040,
    nose: 0xe05a7a,
    pattern: 'tabby',
    ears: 'normal',
    tail: 'thin',
    longFur: false,
    size: 1,
  },
  {
    id: 'nero',
    name: 'Gatto nero',
    blurb: 'Elegante e silenzioso. Porta fortuna (ai pesci, meno).',
    fur: 0x2e2a36,
    dark: 0x17141d,
    light: 0x4a4456,
    patch: 0x17141d,
    eye: 0xffd23a,
    nose: 0x5a4a5e,
    pattern: 'solid',
    ears: 'normal',
    tail: 'thin',
    longFur: false,
    size: 1,
  },
  {
    id: 'siamese',
    name: 'Siamese',
    blurb: 'Occhi azzurri, maschera scura e molte opinioni.',
    fur: 0xf2e6cf,
    dark: 0x5a3e2e,
    light: 0xfff6e6,
    patch: 0x5a3e2e,
    eye: 0x4fb8ff,
    nose: 0x3a2a22,
    pattern: 'points',
    ears: 'big',
    tail: 'thin',
    longFur: false,
    size: 0.95,
  },
  {
    id: 'tuxedo',
    name: 'Tuxedo',
    blurb: 'Sempre in smoking, pronto per una cena di gala a base di tonno.',
    fur: 0x26232c,
    dark: 0x141218,
    light: 0xf4f1ea,
    patch: 0x141218,
    eye: 0x9fe06a,
    nose: 0xe07a90,
    pattern: 'tuxedo',
    ears: 'normal',
    tail: 'thin',
    longFur: false,
    size: 1,
  },
  {
    id: 'calico',
    name: 'Calico',
    blurb: 'Tricolore: bianco, arancio e nero. Ogni macchia è unica.',
    fur: 0xf6f1e8,
    dark: 0x2a2630,
    light: 0xffffff,
    patch: 0xe8923a,
    eye: 0xe8b23a,
    nose: 0xf08aa0,
    pattern: 'calico',
    ears: 'normal',
    tail: 'thin',
    longFur: false,
    size: 0.95,
  },
  {
    id: 'certosino',
    name: 'Certosino',
    blurb: 'Grigio-blu, tondo e placido. Occhi color rame.',
    fur: 0x7f8ea3,
    dark: 0x5c6a7e,
    light: 0x98a6ba,
    patch: 0x5c6a7e,
    eye: 0xf09a30,
    nose: 0x56606e,
    pattern: 'solid',
    ears: 'normal',
    tail: 'short',
    longFur: false,
    size: 1.05,
  },
  {
    id: 'mainecoon',
    name: 'Maine Coon',
    blurb: 'Gigante buono: ciuffi sulle orecchie e coda da scoiattolo.',
    fur: 0x8a6440,
    dark: 0x4e3622,
    light: 0xd9c0a0,
    patch: 0x4e3622,
    eye: 0xc8d040,
    nose: 0x9a5a50,
    pattern: 'tabby',
    ears: 'tufted',
    tail: 'fluffy',
    longFur: true,
    size: 1.12,
  },
  {
    id: 'scottish',
    name: 'Scottish Fold',
    blurb: 'Orecchie piegate, faccia da gufo, sguardo sorpreso.',
    fur: 0xc8c2b8,
    dark: 0x8a8278,
    light: 0xece6dc,
    patch: 0x8a8278,
    eye: 0xe8a020,
    nose: 0xd08a90,
    pattern: 'tabby',
    ears: 'folded',
    tail: 'short',
    longFur: false,
    size: 1,
  },
];

export const DEFAULT_BREED_ID = 'rosso';

export function breedById(id: string | null | undefined): Breed {
  return BREEDS.find((b) => b.id === id) ?? BREEDS.find((b) => b.id === DEFAULT_BREED_ID)!;
}
