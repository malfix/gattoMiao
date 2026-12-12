// Profiles a running preview build (npm run build && npx vite preview). Usage: node tools/profile.mjs [gpu]
import { chromium } from 'playwright';
const gpu = process.argv[2] === 'gpu';
const b = await chromium.launch(gpu ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
for (let i = 0; i < 40; i++) { try { await p.goto('http://localhost:4173/?debug=1&level=level4'); break; } catch { await new Promise(r => setTimeout(r, 250)); } }
await p.waitForFunction(() => window.__game?.scene.isActive('Game'));
await p.waitForTimeout(1500);
const cdp = await p.context().newCDPSession(p);
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start'); await p.waitForTimeout(4000);
const { profile } = await cdp.send('Profiler.stop');
const self = new Map(); const total = profile.samples.length;
const byId = new Map(profile.nodes.map(n => [n.id, n]));
const counts = new Map(); for (const s of profile.samples) counts.set(s, (counts.get(s) || 0) + 1);
for (const [id, c] of counts) { const n = byId.get(id); const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) || 0) + c); }
const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 22);
console.log(gpu ? 'GPU' : 'SW', 'fps', (await p.evaluate(() => window.__game.loop.actualFps)).toFixed(1), 'children', await p.evaluate(() => window.__game.scene.getScene('Game').children.length));
for (const [k, c] of top) console.log((100 * c / total).toFixed(1).padStart(5) + '%', k.slice(0, 110));
await b.close();
