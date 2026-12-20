// Secret levels: `node tools/build-secrets.mjs` rewrites public/levels/secret{1..5}.json.
// One per world, opened from the album with paw prints (SECRET_LEVELS in src/config.ts): a
// gauntlet of that world's mechanics with plenty of fish, no bell and no paw prints of their own.
// Islands are drawn as rectangles (same helpers as tools/build-world5.mjs). `npm test` checks them
// like the other levels.
import { writeFileSync } from 'node:fs';

const fmt = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, s) => `[${s.replace(/\s+/g, ' ')}]`);
const tilesBy = (heights, fn) => heights.map((row, y) => row.map((h, x) => fn(x, y, h)));
const save = (n, lvl) => writeFileSync(new URL(`../public/levels/secret${n}.json`, import.meta.url), fmt(lvl) + '\n');
const shore = (heights, x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => (heights[y + dy]?.[x + dx] ?? 0) === 0);
function grid(w, d, ...rects) {
  const g = Array.from({ length: d }, () => Array(w).fill(0));
  for (const [x0, y0, x1, y1, h] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = h;
  return g;
}
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const col = (x, y0, y1) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);
const updraft = (x, y, w, d, up, on = 2.2, off = 1.4) => ({ x, y, w, d, dx: 0, dy: 0, strength: 1, on, off, up });

// ---------------- Secret 1: La grotta dei pesci d'oro (world 1: planks, a mushroom, crab, frog, hedgehog)
{
  const heights = grid(22, 12, [0, 7, 3, 11, 1], [12, 7, 15, 11, 1], [12, 1, 15, 5, 4], [18, 0, 21, 5, 4]);
  save(1, {
    name: 'La grotta dei pesci d’oro',
    mood: 'alba',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 4 ? 'roccia' : shore(heights, x, y) ? 'sabbia' : (x + y) % 6 === 0 ? 'fiorito' : null)),
    spawn: { x: 1, y: 9 },
    exit: { x: 20, y: 2, requires: 9 },
    fish: [{ x: 0, y: 7 }, { x: 3, y: 11 }, { x: 0, y: 11 }, { x: 15, y: 7 }, { x: 15, y: 11 }, { x: 12, y: 4 }, { x: 15, y: 1 }, { x: 21, y: 5 }, { x: 19, y: 0 }, { x: 21, y: 0 }],
    breakables: [{ x: 12, y: 11, contains: 'fish' }],
    checkpoints: [{ x: 14, y: 9 }],
    crumbles: row(9, 4, 11).map(([x, y]) => ({ x, y, z: 1 })),
    cushions: [{ x: 13, y: 7 }],
    hazards: [{ type: 'spikes', x: 14, y: 4 }],
    enemies: [
      { type: 'granchio', path: [[12, 10], [15, 10]], speed: 1.4 },
      { type: 'rana', path: [[12, 2], [15, 2]], speed: 1 },
      { type: 'riccio', path: [[18, 4], [21, 4]], speed: 1 },
    ],
    hints: ['Una grotta segreta piena di pesci!'],
  });
}

// ---------------- Secret 2: Il sentiero nascosto (world 2: an updraft, a pressure plate, a moving mushroom)
{
  const heights = grid(20, 14, [0, 8, 5, 13, 1], [0, 0, 5, 6, 4], [13, 0, 17, 4, 4], [13, 8, 18, 13, 1], [9, 10, 11, 12, 5]);
  save(2, {
    name: 'Il sentiero nascosto',
    mood: 'autunno',
    par: 45,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 5 ? 'roccia' : h >= 3 ? 'muschio' : shore(heights, x, y) ? 'sabbia' : 'foglie')),
    spawn: { x: 3, y: 11 },
    exit: { x: 18, y: 9, requires: 9 },
    fish: [{ x: 5, y: 13 }, { x: 0, y: 8 }, { x: 0, y: 0 }, { x: 5, y: 6 }, { x: 17, y: 0 }, { x: 13, y: 4 }, { x: 18, y: 8 }, { x: 16, y: 13 }, { x: 9, y: 10 }, { x: 11, y: 12 }, { x: 10, y: 11 }],
    checkpoints: [{ x: 2, y: 5 }, { x: 15, y: 1 }],
    winds: [updraft(1, 8, 2, 2, 5)],
    plates: [{ x: 4, y: 2, time: 6, bridge: row(2, 6, 12), gate: [] }],
    movingCushions: [{ path: [[13, 10], [13, 12]], speed: 0.8 }],
    enemies: [
      { type: 'granchio', path: [[0, 12], [4, 12]], speed: 1.4 },
      { type: 'riccio', path: [[13, 3], [17, 3]], speed: 1.1 },
      { type: 'rana', path: [[15, 12], [18, 12]], speed: 0.9 },
    ],
    hints: ['Il sentiero nascosto del bosco', 'Corrente, pedana, fungo: li conosci già tutti'],
  });
}

// ---------------- Secret 3: I tetti segreti (world 3: tightropes over the water, slippery tiles, rival cats)
{
  const heights = grid(16, 17, [0, 0, 3, 5, 3], [12, 0, 15, 5, 3], [12, 13, 15, 16, 3], [0, 13, 4, 16, 2]);
  save(3, {
    name: 'I tetti segreti',
    mood: 'tramonto',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h === 0 ? null : x >= 12 ? 'tegole' : h >= 3 ? 'lastre' : 'ciottoli')),
    spawn: { x: 1, y: 2 },
    exit: { x: 1, y: 15, requires: 9 },
    fish: [{ x: 0, y: 0 }, { x: 3, y: 5 }, { x: 8, y: 2, z: 3 }, { x: 15, y: 0 }, { x: 12, y: 5 }, { x: 13, y: 9, z: 3 }, { x: 15, y: 13 }, { x: 12, y: 16 }, { x: 8, y: 14, z: 3 }, { x: 0, y: 13 }, { x: 4, y: 16 }],
    checkpoints: [{ x: 14, y: 1 }, { x: 14, y: 14 }],
    ropes: [
      { from: [4, 2], to: [11, 2], z: 3 },
      { from: [13, 6], to: [13, 12], z: 3 },
      { from: [11, 14], to: [5, 14], z: 3 },
    ],
    enemies: [
      { type: 'gatto', path: [[12, 4], [15, 4]], speed: 1.3 },
      { type: 'gatto', path: [[12, 15], [15, 15]], speed: 1.2 },
    ],
    hints: ['Tre corde sopra il canale: resta al centro'],
  });
}

// ---------------- Secret 4: Il giardino nascosto (world 4: light bridges, boxes, an islet only a box reaches)
{
  const heights = grid(16, 16, [0, 0, 3, 3, 1], [12, 0, 15, 3, 1], [12, 12, 15, 15, 1], [0, 12, 3, 15, 1], [7, 7, 8, 8, 2]);
  save(4, {
    name: 'Il giardino nascosto',
    mood: 'lanterne',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h === 0 ? null : h >= 2 ? 'lastre' : shore(heights, x, y) ? 'ciottoli' : (x + 2 * y) % 7 === 0 ? 'fiorito' : null)),
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 14, requires: 8 },
    fish: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 15, y: 0 }, { x: 12, y: 1 }, { x: 15, y: 12 }, { x: 12, y: 12 }, { x: 0, y: 15 }, { x: 3, y: 12 }, { x: 8, y: 8 }, { x: 7, y: 8 }],
    checkpoints: [{ x: 13, y: 1 }, { x: 14, y: 13 }],
    boxes: [
      { a: [14, 2], b: [13, 13] },
      { a: [3, 3], b: [7, 7] },
    ],
    lightBridges: [
      { cells: row(1, 4, 11), z: 1, view: 1 },
      { cells: row(14, 4, 11), z: 1, view: 3 },
    ],
    enemies: [
      { type: 'granchio', path: [[12, 3], [15, 3]], speed: 1.4 },
      { type: 'gatto', path: [[12, 15], [15, 15]], speed: 1.2 },
    ],
    hints: ['Un giardino che nessuno ha mai visto'],
  });
}

// ---------------- Secret 5: Il cuore delle ombre (world 5: light, shadow, light, shadow, then old planks)
{
  const heights = grid(24, 24, [0, 0, 2, 2, 1], [11, 0, 13, 2, 1], [11, 11, 13, 13, 1], [22, 11, 23, 13, 1], [21, 22, 23, 23, 1], [10, 21, 12, 23, 1]);
  save(5, {
    name: 'Il cuore delle ombre',
    mood: 'sera',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h === 0 ? null : shore(heights, x, y) ? 'ciottoli' : (x + y) % 4 === 0 ? 'muschio' : 'lastre')),
    spawn: { x: 1, y: 1 },
    exit: { x: 11, y: 22, requires: 8 },
    fish: [{ x: 0, y: 0 }, { x: 13, y: 0 }, { x: 11, y: 2 }, { x: 13, y: 11 }, { x: 11, y: 12 }, { x: 23, y: 11 }, { x: 23, y: 13 }, { x: 21, y: 23 }, { x: 10, y: 21 }, { x: 12, y: 21 }],
    checkpoints: [{ x: 12, y: 1 }, { x: 22, y: 12 }, { x: 22, y: 23 }],
    lightBridges: [
      { cells: row(1, 3, 10), z: 1, view: 1 },
      { cells: col(12, 3, 10), z: 1, view: 1, shadow: true },
      { cells: row(12, 14, 21), z: 1, view: 3 },
      { cells: col(22, 14, 21), z: 1, view: 3, shadow: true },
    ],
    crumbles: row(22, 13, 20).map(([x, y]) => ({ x, y, z: 1 })),
    enemies: [
      { type: 'rana', path: [[11, 13], [13, 13]], speed: 0.9 },
      { type: 'gatto', path: [[10, 23], [12, 23]], speed: 1 },
    ],
    hints: ['Il cuore delle rovine: luce, ombra, luce, ombra'],
  });
}
console.log('secret levels written');
