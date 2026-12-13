/**
 * Level share codes: the level JSON, deflated and written in base64url, behind a version prefix.
 * They travel in links (#lvl=<code>), so no server is needed. Uses the browser's (and Node's)
 * CompressionStream.
 */
const PREFIX = 'g1.';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([data as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Any JSON value as `prefix` + base64url(deflate(JSON)). */
export async function encodeData(prefix: string, data: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(data));
  return prefix + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

/** The JSON inside a code made by encodeData with the same prefix. Throws on a bad code. */
export async function decodeData(prefix: string, code: string): Promise<unknown> {
  const c = code.trim();
  if (!c.startsWith(prefix)) throw new Error('wrong kind of gattoMiao code');
  const bytes = await pipe(fromBase64Url(c.slice(prefix.length)), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export const encodeLevel = (level: unknown): Promise<string> => encodeData(PREFIX, level);

/** The level JSON inside a code (not validated: run it through parseLevel). Throws on a bad code. */
export const decodeLevel = (code: string): Promise<unknown> => decodeData(PREFIX, code);

/** The code inside a pasted link or text ("...#lvl=g1.xxx", or the bare code). */
export function codeFromText(text: string): string | null {
  const m = /(?:#lvl=)?(g1\.[A-Za-z0-9_-]+)/.exec(text.trim());
  return m ? m[1]! : null;
}

/** Short stable id of a code (FNV-1a), for de-duplicating imports. */
export function codeId(code: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
