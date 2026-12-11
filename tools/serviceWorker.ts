import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

/** Every file under `dir`, as paths relative to it with '/' separators. */
function listFiles(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p, base) : [relative(base, p).split('\\').join('/')];
  });
}

/**
 * Emits `sw.js` at build time: precaches the whole build (hashed bundle, index, levels, icons) so the
 * game works offline after the first visit. The cache name hashes the file list and contents, so
 * every deploy gets a fresh cache and old ones are deleted on activation.
 * Strategy: files with a content hash in their name (the bundle under assets/) are cache-first,
 * since a given name never changes. Everything else (the page, levels, icons) is network-first with
 * the cache as offline fallback: the page and the data it loads always come from the same deploy
 * (cache-first levels once served an old level file to a new bundle right after a deploy).
 */
export function serviceWorker(): Plugin {
  return {
    name: 'gattomiao-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicDir = join(process.cwd(), 'public');
      const files = ['./', ...Object.keys(bundle), ...listFiles(publicDir)].filter((f) => f !== 'sw.js').map((f) => (f === './' ? f : `./${f}`));
      const hash = createHash('sha256');
      for (const [name, chunk] of Object.entries(bundle)) hash.update(name).update(chunk.type === 'chunk' ? chunk.code : String(chunk.source));
      for (const f of listFiles(publicDir)) hash.update(f).update(readFileSync(join(publicDir, f)));
      const version = hash.digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(version, files) });
    },
  };
}

function swSource(version: string, files: string[]): string {
  return `// Generated at build time by tools/serviceWorker.ts — do not edit.
const CACHE = 'gattomiao-${version}';
const FILES = ${JSON.stringify(files, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gattomiao-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // ignoreVary: servers send 'Vary: Origin' and module scripts carry an Origin header the precache lacked.
  const cached = (key) => caches.match(key, { ignoreSearch: true, ignoreVary: true });
  if (new URL(req.url).pathname.includes('/assets/')) {
    // Hashed file names: the content behind a name never changes.
    event.respondWith(cached(req).then((hit) => hit || fetch(req)));
    return;
  }
  // Network first: a new deploy shows up as soon as we are online; offline falls back to the cache.
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => cached(key)),
  );
});
`;
}
