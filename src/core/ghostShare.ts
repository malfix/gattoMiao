import { parseGhost, serializeGhost, type Ghost } from './ghost';
import { decodeData, encodeData } from './levelCode';

/**
 * Ghost race links: a best-run ghost of a shipped level, with the runner's name, packed in a link
 * (#ghost=<code>). Whoever opens it races against that ghost on that level.
 */
const PREFIX = 'gh1.';

export interface SharedGhost {
  level: string;
  name: string;
  ghost: Ghost;
}

export async function encodeGhost(level: string, name: string, ghost: Ghost): Promise<string> {
  return encodeData(PREFIX, { l: level, n: name, g: serializeGhost(ghost) });
}

/** Throws on a bad code. */
export async function decodeGhost(code: string): Promise<SharedGhost> {
  const d = (await decodeData(PREFIX, code)) as { l?: unknown; n?: unknown; g?: unknown };
  const ghost = typeof d.g === 'string' ? parseGhost(d.g) : null;
  if (typeof d.l !== 'string' || !/^level\d+$/.test(d.l) || !ghost) throw new Error('bad ghost code');
  return { level: d.l, name: typeof d.n === 'string' ? d.n.slice(0, 14) : '', ghost };
}

/** The ghost code inside a pasted link or text. */
export function ghostCodeFromText(text: string): string | null {
  const m = /(?:#ghost=)?(gh1\.[A-Za-z0-9_-]+)/.exec(text.trim());
  return m ? m[1]! : null;
}
