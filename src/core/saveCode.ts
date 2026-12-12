/**
 * Save codes: every gattoMiao.* entry of localStorage (progress, settings, statistics, shared levels,
 * the level in the editor) packed into one string to move a game between devices. Ghosts are left
 * out: they are large and come back on the next good run. Format: "gmsave1." + base64url(deflate(JSON)).
 */
const PREFIX = 'gmsave1.';
const KEY_PREFIX = 'gattoMiao.';
const SKIP = /^gattoMiao\.ghost\./;

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());
}
const b64 = (u: Uint8Array) => {
  let bin = '';
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

/** The entries a save code carries, from any key → value map (localStorage in the game). */
export function saveEntries(all: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(all)) if (k.startsWith(KEY_PREFIX) && !SKIP.test(k)) out[k] = v;
  return out;
}

export async function encodeSave(entries: Record<string, string>): Promise<string> {
  return PREFIX + b64(await pipe(new TextEncoder().encode(JSON.stringify(entries)), new CompressionStream('deflate-raw')));
}

/** The entries in a save code. Throws if it is not a valid code. */
export async function decodeSave(code: string): Promise<Record<string, string>> {
  const c = code.trim();
  if (!c.startsWith(PREFIX)) throw new Error('not a gattoMiao save code');
  const data = JSON.parse(new TextDecoder().decode(await pipe(unb64(c.slice(PREFIX.length)), new DecompressionStream('deflate-raw')))) as unknown;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('bad save');
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) if (k.startsWith(KEY_PREFIX) && typeof v === 'string') out[k] = v;
  return out;
}
