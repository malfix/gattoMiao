import type { Material } from '../level/schema';

/** Kinds of footstep sound. */
export type StepKind = 'grass' | 'dirt' | 'sand' | 'stone' | 'wood' | 'ice' | 'mud';

/** Footstep sound for a ground material; anything standing on a solid (raft, planks, bridge, crate) sounds like wood. */
export function stepKindFor(m: Material | undefined, onSolid: boolean): StepKind {
  if (onSolid) return 'wood';
  switch (m) {
    case 'sentiero':
      return 'dirt';
    case 'sabbia':
      return 'sand';
    case 'assi':
      return 'wood';
    case 'ghiaccio':
      return 'ice';
    case 'fango':
      return 'mud';
    case 'ciottoli':
    case 'ghiaia':
    case 'roccia':
    case 'muschio':
    case 'lastre':
      return 'stone';
    default:
      return 'grass';
  }
}
