// World 4, the lantern garden: `node tools/build-world4.mjs` rewrites public/levels/level{28..36}.json
// (levels 1-27 come from tools/build-levels.mjs, same map format: digit = column height, '.' = water).
// New mechanics: lightBridges (solid only in one view: turn it with Q/E, LB/RB, ⟲ ⟳) and boxes
// (cardboard box pairs). A stretch that must need a bridge or a box is at least 7 cells of water
// wide (the jump rules allow 6 on the level), see src/level/graph.ts. `npm test` checks every level.
import { writeFileSync } from 'node:fs';
import { withLife } from './life.mjs';

const parse = (rows) => rows.map((r) => [...r.replace(/\s/g, '')].map((c) => (c === '.' ? 0 : Number(c))));
const fmt = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, s) => `[${s.replace(/\s+/g, ' ')}]`);
const tilesBy = (heights, fn) => heights.map((row, y) => row.map((h, x) => fn(x, y, h)));
const save = (n, lvl) => writeFileSync(new URL(`../public/levels/level${n}.json`, import.meta.url), fmt(withLife(n, lvl)) + '\n');
const shore = (heights, x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => (heights[y + dy]?.[x + dx] ?? 0) === 0);
/** Garden look: lawn with flower beds and raked-gravel paths, pebbles on the shore, moss on the steps, stone slabs up high. */
const garden = (heights, x, y, h) =>
  h === 0 ? null : h >= 3 ? 'lastre' : h === 2 ? 'muschio' : shore(heights, x, y) ? 'ciottoli' : (x + 2 * y) % 7 === 0 ? 'fiorito' : (x * 3 + y) % 11 === 0 ? 'ghiaia' : null;
/** Cells [x, y] of a straight run, ends included. */
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);
const col = (x, y0, y1) => Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i]);

// ---------------- Level 28: Le prime lanterne (one light bridge: turn the view once)
{
  const heights = parse([
    '1111..........1111',
    '1111..........1111',
    '1221..........1111',
    '1111..........1221',
    '1111..........1111',
    '..........11......',
    '..........11......',
  ]);
  save(28, {
    name: 'Le prime lanterne',
    mood: 'tramonto',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 11, y: 6 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 17, y: 0, requires: 3 },
    fish: [{ x: 0, y: 4 }, { x: 2, y: 2 }, { x: 15, y: 3 }, { x: 10, y: 6 }],
    checkpoints: [{ x: 14, y: 1 }],
    lightBridges: [{ cells: row(1, 4, 13), z: 1, view: 1 }],
    hints: ['Una passerella di luce! Si accende solo da un lato', '{rotateRight}: ruota la vista finché si illumina', 'Se ruoti mentre ci sei sopra, si spegne!'],
  });
}

// ---------------- Level 29: Le scatole (cardboard box pairs)
{
  const heights = parse([
    '111........111.....',
    '111........111.....',
    '111........111.....',
    '...........111.....',
    '...................',
    '1111.............11',
    '1111.............11',
    '1111.............11',
  ]);
  save(29, {
    name: 'Le scatole',
    mood: 'alba',
    par: 15,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 3, y: 7 }, // secret
    spawn: { x: 0, y: 1 },
    exit: { x: 18, y: 7, requires: 4 },
    fish: [{ x: 0, y: 0 }, { x: 1, y: 6 }, { x: 12, y: 0 }, { x: 11, y: 3 }, { x: 17, y: 5 }],
    checkpoints: [{ x: 12, y: 2 }],
    boxes: [
      { a: [2, 1], b: [11, 1] },
      { a: [13, 3], b: [17, 6] },
    ],
    hints: ['Scatole di cartone: entra in una...', '...e sbuchi da quella col nastro dello stesso colore'],
  });
}

// ---------------- Level 30: Il ponte che gira (two bridges, two views, an island between)
{
  const heights = parse([
    '.......................',
    '111.................111',
    '111.......111.......111',
    '111.......121.......111',
    '111.......111.......111',
    '111.................111',
    '.......................',
    '.......................',
    '.......................',
    '.......................',
    '.......................',
    '.......................',
    '..........111..........',
    '..........111..........',
  ]);
  save(30, {
    name: 'Il ponte che gira',
    mood: 'lanterne',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 12, y: 12 }, // secret
    spawn: { x: 1, y: 3 },
    exit: { x: 21, y: 3, requires: 4 },
    fish: [{ x: 0, y: 5 }, { x: 10, y: 2 }, { x: 10, y: 13 }, { x: 21, y: 1 }, { x: 22, y: 5 }],
    checkpoints: [{ x: 12, y: 4 }],
    lightBridges: [
      { cells: row(3, 3, 9), z: 1, view: 1 },
      { cells: row(3, 13, 19), z: 1, view: 3 },
      { cells: col(11, 5, 11), z: 1, view: 2 },
    ],
    enemies: [{ type: 'riccio', path: [[20, 1], [20, 5]], speed: 1.3 }],
    hints: ['Ogni passerella si accende da un lato diverso: guarda le frecce'],
  });
}

// ---------------- Level 31: La scatola sul tetto (a box up to the plateau no jump reaches)
{
  const heights = parse([
    '....4444....3333',
    '....4444....3333',
    '....4444....3333',
    '................',
    '1111111.........',
    '1111111..2222...',
    '1122111..2222...',
    '1122111..2222...',
    '1111111.........',
    '1111111.........',
  ]);
  save(31, {
    name: 'La scatola sul tetto',
    mood: 'lanterne',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 13, y: 2 }, // secret
    spawn: { x: 1, y: 8 },
    exit: { x: 5, y: 1, requires: 5 },
    fish: [{ x: 0, y: 4 }, { x: 2, y: 6 }, { x: 10, y: 6 }, { x: 15, y: 0 }, { x: 4, y: 2 }],
    checkpoints: [{ x: 11, y: 5 }],
    boxes: [{ a: [6, 9], b: [7, 0] }],
    enemies: [{ type: 'rana', path: [[0, 9], [4, 9]], speed: 1.2 }],
    hints: ['Il terrazzo è troppo alto per saltare: cerca la scatola'],
  });
}

// ---------------- Level 32: Il labirinto di luce (four bridges, four views)
{
  const heights = parse([
    '111.......111',
    '111.......121',
    '111.......111',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '111.......111',
    '111.......111',
    '111.......111',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '111..........',
    '111..........',
    '111..........',
  ]);
  save(32, {
    name: 'Il labirinto di luce',
    mood: 'lanterne',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 12, y: 10 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 1, y: 21, requires: 4 },
    fish: [{ x: 0, y: 0 }, { x: 11, y: 1 }, { x: 10, y: 12 }, { x: 0, y: 10 }, { x: 2, y: 22 }],
    checkpoints: [{ x: 11, y: 11 }],
    lightBridges: [
      { cells: row(1, 3, 9), z: 1, view: 1 },
      { cells: col(11, 3, 9), z: 1, view: 2 },
      { cells: row(11, 3, 9), z: 1, view: 3 },
      { cells: col(1, 13, 19), z: 1, view: 0 },
    ],
    hints: ['Quattro passerelle, quattro lati: torna a guardare da dove sei partito'],
  });
}

// ---------------- Level 33: Il giardino dei gatti (a box, a bridge, rival cats)
{
  const heights = parse([
    '11122........22222',
    '11122........22222',
    '11111........22222',
    '11111........22222',
    '11111........22222',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '11111.............',
    '11111.............',
    '11111........22222',
    '11111........22222',
    '11111........22222',
  ]);
  save(33, {
    name: 'Il giardino dei gatti',
    mood: 'lanterne',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 4, y: 10 }, // secret
    spawn: { x: 1, y: 3 },
    exit: { x: 16, y: 14, requires: 4 },
    fish: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 14 }, { x: 17, y: 0 }, { x: 13, y: 12 }],
    checkpoints: [{ x: 14, y: 2 }],
    boxes: [{ a: [4, 4], b: [13, 4] }],
    lightBridges: [{ cells: col(15, 5, 11), z: 2, view: 2 }],
    enemies: [
      { type: 'gatto', path: [[13, 13], [17, 13]], speed: 1.4 },
      { type: 'rana', path: [[0, 12], [4, 12]], speed: 1.2 },
    ],
    hints: ['Dall’altra parte del giardino vivono gatti poco ospitali'],
  });
}

// ---------------- Level 34: Le lanterne sospese (bridges between pillars over a safe lawn)
{
  const heights = parse([
    '........................',
    '.333.......333.......333',
    '.333.......333.......333',
    '.333.......333.......333',
    '........................',
    '..2.....................',
    '..2.....................',
    '........................',
    '111111111111111111111111',
    '111111111111111111111111',
    '111111111111111111111111',
    '111111111111111111111111',
  ]);
  save(34, {
    name: 'Le lanterne sospese',
    mood: 'lanterne',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 11, y: 1 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 22, y: 2, requires: 4 },
    fish: [{ x: 0, y: 11 }, { x: 23, y: 11 }, { x: 1, y: 1 }, { x: 13, y: 3 }, { x: 23, y: 1 }],
    checkpoints: [{ x: 12, y: 2 }],
    lightBridges: [
      { cells: row(2, 4, 10), z: 3, view: 1 },
      { cells: row(2, 14, 20), z: 3, view: 3 },
    ],
    enemies: [{ type: 'riccio', path: [[5, 10], [18, 10]], speed: 1.5 }],
    hints: ['Se la passerella si spegne cadi sul prato: niente acqua qui sotto'],
  });
}

// ---------------- Level 35: La notte delle scatole (bridge, box, bridge)
{
  const heights = parse([
    '1111.......2222',
    '1111.......2222',
    '1111.......2222',
    '1111.......2222',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '1111.......1111',
    '1111.......1111',
    '1111.......1111',
    '1111.......1111',
  ]);
  save(35, {
    name: 'La notte delle scatole',
    mood: 'lanterne',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 3, y: 11 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 13, y: 13, requires: 4 },
    fish: [{ x: 3, y: 0 }, { x: 0, y: 3 }, { x: 13, y: 1 }, { x: 1, y: 14 }, { x: 14, y: 14 }],
    checkpoints: [{ x: 1, y: 12 }],
    lightBridges: [
      { cells: row(1, 4, 10), z: 1, view: 2 },
      { cells: row(13, 4, 10), z: 1, view: 1 },
    ],
    boxes: [{ a: [14, 3], b: [0, 11] }],
    enemies: [
      { type: 'rana', path: [[11, 0], [11, 3]], speed: 1.2 },
      { type: 'gatto', path: [[11, 12], [14, 12]], speed: 1.4 },
    ],
    hints: ['Passerella, scatola, passerella: ricorda da che lato si accende ognuna'],
  });
}

// ---------------- Level 36: Il gufo delle lanterne (the owl; a bridge to the cat bed)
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
  save(36, {
    name: 'Il gufo delle lanterne',
    mood: 'lanterne',
    par: 70,
    heights,
    tiles: tilesBy(heights, (x, y, h) => garden(heights, x, y, h)),
    bell: { x: 15, y: 11 }, // secret
    spawn: { x: 8, y: 18 },
    exit: { x: 9, y: 0, requires: 4 },
    boss: { x: 8, y: 14, radius: 3.5, kind: 'gufo' },
    fish: [{ x: 2, y: 12 }, { x: 15, y: 13 }, { x: 8, y: 10 }, { x: 4, y: 16 }, { x: 12, y: 16 }],
    checkpoints: [{ x: 8, y: 17 }],
    lightBridges: [{ cells: [...col(8, 2, 8), ...col(9, 2, 8)], z: 1, view: 2 }],
    hints: ['Il gufo! Battilo, poi accendi la passerella verso la cuccia'],
  });
}
console.log('world 4 levels written');
