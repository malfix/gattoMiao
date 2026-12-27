// World 5, the shadow ruins: `node tools/build-world5.mjs` rewrites public/levels/level{37..45}.json
// (levels 1-27 come from tools/build-levels.mjs, 28-36 from tools/build-world4.mjs).
// New mechanic: shadow bridges (lightBridges with shadow: true), the opposite of the lantern
// bridges: solid in every view but their own, where the light melts them. Mixed with light bridges
// they make the player pick the one view that holds the way on. A stretch that must need a bridge
// is at least 7 cells of water wide (the jump rules allow 6 on the level), see src/level/graph.ts.
// Islands are drawn as rectangles (rect) rather than ASCII maps. `npm test` checks every level.
import { writeFileSync } from 'node:fs';
import { withLife } from './life.mjs';

const fmt = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, s) => `[${s.replace(/\s+/g, ' ')}]`);
const tilesBy = (heights, fn) => heights.map((row, y) => row.map((h, x) => fn(x, y, h)));
const save = (n, lvl) => writeFileSync(new URL(`../public/levels/level${n}.json`, import.meta.url), fmt(withLife(n, lvl)) + '\n');
const parse = (rows) => rows.map((r) => [...r.replace(/\s/g, '')].map((c) => (c === '.' ? 0 : Number(c))));
const shore = (heights, x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => (heights[y + dy]?.[x + dx] ?? 0) === 0);
/** Ruins look: mossy flagstones up high, broken rock on the steps, pebbles on the shore, tall grass between. */
const ruins = (heights, x, y, h) =>
  h === 0 ? null : h >= 3 ? ((x + y) % 4 === 0 ? 'muschio' : 'lastre') : h === 2 ? 'roccia' : shore(heights, x, y) ? 'ciottoli' : (x * 2 + y) % 5 === 0 ? 'erbaalta' : null;
/** A w×d water map with the given rectangles of land: [x0, y0, x1, y1, h] (ends included). */
function grid(w, d, ...rects) {
  const g = Array.from({ length: d }, () => Array(w).fill(0));
  for (const [x0, y0, x1, y1, h] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = h;
  return g;
}
/** Cells [x, y] of a straight run, ends included. */
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const col = (x, y0, y1) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);
const level = (n, def) => save(n, { ...def, tiles: tilesBy(def.heights, (x, y, h) => ruins(def.heights, x, y, h)) });

// ---------------- Level 37: La prima ombra (two shadow bridges: turn once, then again)
{
  const heights = grid(18, 18, [0, 0, 3, 4, 1], [13, 0, 16, 4, 1], [12, 14, 17, 17, 1]);
  level(37, {
    name: 'La prima ombra',
    mood: 'sera',
    par: 30,
    heights,
    bell: { x: 0, y: 4 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 16, y: 16, requires: 5 },
    fish: [{ x: 0, y: 0 }, { x: 3, y: 3 }, { x: 16, y: 0 }, { x: 13, y: 4 }, { x: 17, y: 17 }, { x: 12, y: 15 }],
    checkpoints: [{ x: 15, y: 2 }],
    lightBridges: [
      { cells: row(2, 4, 12), z: 1, view: 0, shadow: true },
      { cells: col(14, 5, 13), z: 1, view: 1, shadow: true },
    ],
    hints: ['Una passerella d’ombra: c’è sempre, tranne quando la guardi da questo lato', 'Ruota la vista ({rotateLeft} / {rotateRight}) e compare'],
  });
}

// ---------------- Level 38: Luce e ombra (a light bridge, then a shadow bridge that the same view melts)
{
  const heights = grid(14, 14, [0, 0, 2, 2, 1], [11, 0, 13, 2, 1], [11, 11, 13, 13, 1], [0, 11, 2, 13, 1]);
  level(38, {
    name: 'Luce e ombra',
    mood: 'tramonto',
    par: 30,
    heights,
    bell: { x: 2, y: 0 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 12, requires: 5 },
    fish: [{ x: 0, y: 0 }, { x: 13, y: 0 }, { x: 11, y: 2 }, { x: 11, y: 13 }, { x: 0, y: 13 }, { x: 2, y: 11 }],
    checkpoints: [{ x: 12, y: 1 }, { x: 13, y: 12 }],
    enemies: [{ type: 'rana', path: [[11, 11], [13, 11]], speed: 0.9 }],
    lightBridges: [
      { cells: row(1, 3, 10), z: 1, view: 1 },
      { cells: col(12, 3, 10), z: 1, view: 1, shadow: true },
      { cells: row(12, 3, 10), z: 1, view: 2 },
    ],
    hints: ['La luce che accende una passerella scioglie quella d’ombra', 'Attraversa, poi ruota ancora'],
  });
}

// ---------------- Level 39: Le scatole nel buio (boxes and a shadow bridge)
{
  const heights = grid(18, 16, [0, 0, 3, 3, 1], [14, 0, 17, 3, 1], [14, 12, 17, 15, 1], [0, 12, 3, 15, 1]);
  level(39, {
    name: 'Le scatole nel buio',
    mood: 'nuvole',
    par: 25,
    heights,
    bell: { x: 0, y: 3 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 14, requires: 5 },
    fish: [{ x: 0, y: 0 }, { x: 17, y: 0 }, { x: 14, y: 3 }, { x: 17, y: 15 }, { x: 0, y: 15 }, { x: 3, y: 12 }],
    checkpoints: [{ x: 15, y: 1 }, { x: 15, y: 13 }],
    enemies: [{ type: 'riccio', path: [[14, 14], [17, 14]], speed: 1 }],
    boxes: [
      { a: [2, 2], b: [15, 2] },
      { a: [16, 15], b: [2, 13] },
    ],
    lightBridges: [{ cells: col(16, 4, 11), z: 1, view: 2, shadow: true }],
    hints: ['Scatole e ombre: entra, sbuca, poi cerca il lato giusto'],
  });
}

// ---------------- Level 40: Il ponte che svanisce (a shadow bridge up high, then old planks down)
{
  const heights = grid(16, 16, [0, 0, 3, 3, 2], [12, 0, 15, 3, 2], [12, 12, 15, 15, 1]);
  level(40, {
    name: 'Il ponte che svanisce',
    mood: 'sera',
    par: 25,
    heights,
    bell: { x: 0, y: 3 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 15, y: 15, requires: 5 },
    fish: [{ x: 0, y: 0 }, { x: 3, y: 3 }, { x: 15, y: 0 }, { x: 12, y: 3 }, { x: 12, y: 15 }, { x: 14, y: 12 }],
    checkpoints: [{ x: 14, y: 2 }, { x: 12, y: 13 }],
    enemies: [{ type: 'gatto', path: [[12, 14], [15, 14]], speed: 1.2 }],
    lightBridges: [{ cells: row(1, 4, 11), z: 2, view: 0, shadow: true }],
    crumbles: col(13, 4, 11).map(([x, y]) => ({ x, y, z: 2 })),
    hints: ['Le assi vecchie sono tornate: non fermarti!'],
  });
}

// ---------------- Level 41: Il cortile del vento (a mushroom up to the ruins, a shadow bridge in the wind)
{
  const heights = grid(23, 13, [0, 6, 4, 12, 1], [6, 0, 10, 6, 4], [19, 0, 22, 4, 4]);
  level(41, {
    name: 'Il cortile del vento',
    mood: 'nuvole',
    par: 30,
    heights,
    bell: { x: 4, y: 12 }, // secret
    spawn: { x: 1, y: 8 },
    exit: { x: 21, y: 1, requires: 5 },
    fish: [{ x: 0, y: 6 }, { x: 1, y: 12 }, { x: 10, y: 0 }, { x: 7, y: 3 }, { x: 22, y: 4 }, { x: 19, y: 0 }],
    checkpoints: [{ x: 9, y: 2 }],
    cushions: [{ x: 4, y: 6 }],
    enemies: [
      { type: 'granchio', path: [[0, 10], [3, 10]], speed: 1.4 },
      { type: 'rana', path: [[6, 5], [10, 5]], speed: 1 },
    ],
    winds: [{ x: 11, y: 2, w: 8, d: 1, dx: 0, dy: 1, strength: 1.2, on: 1.6, off: 2.4 }],
    lightBridges: [{ cells: row(2, 11, 18), z: 4, view: 3, shadow: true }],
    hints: ['Il fungo ti porta sulle rovine', 'Sulla passerella tira vento: aspetta che le foglie si calmino'],
  });
}

// ---------------- Level 42: Due lati (light, shadow, light: three views in a row; ice on the far island)
{
  const heights = grid(16, 16, [0, 0, 3, 3, 1], [12, 0, 15, 3, 1], [12, 12, 15, 15, 1], [0, 12, 3, 15, 1]);
  const base = tilesBy(heights, (x, y, h) => ruins(heights, x, y, h));
  save(42, {
    name: 'Due lati',
    mood: 'lanterne',
    par: 35,
    heights,
    tiles: base.map((r, y) => r.map((m, x) => (x >= 12 && y >= 12 ? 'ghiaccio' : m))),
    bell: { x: 0, y: 3 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 14, requires: 5 },
    fish: [{ x: 0, y: 0 }, { x: 3, y: 3 }, { x: 15, y: 0 }, { x: 12, y: 2 }, { x: 15, y: 15 }, { x: 0, y: 15 }, { x: 3, y: 12 }],
    checkpoints: [{ x: 13, y: 1 }, { x: 13, y: 13 }],
    enemies: [{ type: 'riccio', path: [[12, 3], [15, 3]], speed: 0.9 }],
    lightBridges: [
      { cells: row(1, 4, 11), z: 1, view: 2 },
      { cells: col(13, 4, 11), z: 1, view: 2, shadow: true },
      { cells: row(13, 4, 11), z: 1, view: 0 },
    ],
    hints: ['Tre passerelle, tre viste: guarda le frecce'],
  });
}

// ---------------- Level 43: La torre d'ombra (up a shadow bridge, a mushroom, a light bridge)
{
  const heights = grid(23, 17, [0, 0, 4, 4, 1], [0, 12, 4, 16, 3], [6, 12, 10, 16, 6], [19, 12, 22, 16, 6]);
  level(43, {
    name: 'La torre d’ombra',
    mood: 'tramonto',
    par: 40,
    heights,
    bell: { x: 4, y: 0 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 21, y: 13, requires: 6 },
    fish: [{ x: 0, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 12 }, { x: 4, y: 16 }, { x: 10, y: 12 }, { x: 6, y: 16 }, { x: 22, y: 16 }],
    checkpoints: [{ x: 2, y: 13 }, { x: 8, y: 14 }],
    cushions: [{ x: 4, y: 14 }],
    enemies: [{ type: 'gatto', path: [[0, 15], [3, 15]], speed: 1.1 }],
    lightBridges: [
      { cells: col(2, 5, 11), z: 3, view: 1, shadow: true },
      { cells: row(14, 11, 18), z: 6, view: 3 },
    ],
    hints: ['Sali sulla passerella d’ombra con un salto', 'In cima, il fungo e una passerella di luce'],
  });
}

// ---------------- Level 44: Il labirinto d'ombra (four shadow bridges, each melted by a different view)
{
  const heights = grid(14, 25, [0, 0, 2, 2, 1], [11, 0, 13, 2, 1], [11, 11, 13, 13, 1], [0, 11, 2, 13, 1], [6, 6, 7, 7, 1], [0, 22, 2, 24, 1]);
  level(44, {
    name: 'Il labirinto d’ombra',
    mood: 'lanterne',
    par: 40,
    heights,
    bell: { x: 13, y: 2 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 23, requires: 6 },
    fish: [{ x: 0, y: 0 }, { x: 13, y: 0 }, { x: 11, y: 11 }, { x: 6, y: 6 }, { x: 7, y: 7 }, { x: 2, y: 11 }, { x: 2, y: 24 }],
    checkpoints: [{ x: 12, y: 1 }, { x: 1, y: 12 }],
    enemies: [
      { type: 'rana', path: [[11, 13], [13, 13]], speed: 0.9 },
      { type: 'granchio', path: [[0, 13], [2, 13]], speed: 1.3 },
    ],
    lightBridges: [
      { cells: row(1, 3, 10), z: 1, view: 0, shadow: true },
      { cells: col(12, 3, 10), z: 1, view: 1, shadow: true },
      { cells: row(12, 3, 10), z: 1, view: 2, shadow: true },
      { cells: col(1, 14, 21), z: 1, view: 3, shadow: true },
    ],
    hints: ['Ogni passerella si scioglie da un lato diverso', 'L’isoletta in mezzo si raggiunge con un salto dalla passerella'],
  });
}

// ---------------- Level 45: Il gufo delle rovine (the owl again, faster; a shadow bridge to the cat bed)
{
  const heights = parse([
    '.......2222.......',
    '.......2222.......',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '.....11111111.....',
    '...111111111111...',
    '..33111111111133..',
    '..33111111111133..',
    '..11111111111111..',
    '..11111111111111..',
    '..11111111111111..',
    '..11111111111111..',
    '...111111111111...',
    '.....11111111.....',
    '.......1111.......',
  ]);
  level(45, {
    name: 'Il gufo delle rovine',
    mood: 'sera',
    par: 70,
    heights,
    bell: { x: 15, y: 11 }, // secret
    spawn: { x: 8, y: 18 },
    exit: { x: 9, y: 0, requires: 4 },
    boss: { x: 8, y: 14, radius: 3.5, kind: 'gufo' },
    fish: [{ x: 2, y: 12 }, { x: 15, y: 13 }, { x: 8, y: 10 }, { x: 4, y: 16 }, { x: 12, y: 16 }],
    checkpoints: [{ x: 8, y: 17 }],
    enemies: [{ type: 'riccio', path: [[4, 14], [7, 14]], speed: 0.8 }],
    lightBridges: [{ cells: [...col(8, 2, 8), ...col(9, 2, 8)], z: 1, view: 0, shadow: true }],
    hints: ['Il gufo è tornato! Battilo, poi fai comparire la passerella verso la cuccia'],
  });
}
console.log('world 5 levels written');
