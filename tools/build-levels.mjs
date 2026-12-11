// Level authoring helper: `node tools/build-levels.mjs` rewrites public/levels/level{1,2,3,4}.json.
// The JSON files are what the game loads; edit maps here and regenerate, or edit the JSON directly
// (but then do not regenerate, or your edits are overwritten). `npm test` checks every level is beatable.
// Map rows: one char per cell, digit = column height, '.' = water (void).
// Tiles: surface material per cell (null = default: prato at h1, roccia above). Low cells on the
// shore become sand automatically (see `shore`).
// Hints may use {move} {up} {down} {left} {right} {jump} {dash} {scratch} {pause}: the game shows the player's keys.
import { writeFileSync } from 'node:fs';

const parse = (rows) => rows.map((r) => [...r.replace(/\s/g, '')].map((c) => (c === '.' ? 0 : Number(c))));
const fmt = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, s) => `[${s.replace(/\s+/g, ' ')}]`);
const tilesBy = (heights, fn) => heights.map((row, y) => row.map((h, x) => fn(x, y, h)));
// True for a height-1 cell next to water (4-neighbours, map edge excluded).
const shore = (heights, x, y) =>
  heights[y][x] === 1 && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => heights[y + dy]?.[x + dx] === 0);
const save = (n, lvl) => writeFileSync(new URL(`../public/levels/level${n}.json`, import.meta.url), fmt(lvl) + '\n');

// ---------------- Level 1: Il prato (tutorial)
{
  const heights = parse([
    '11111111100444',
    '11111111100444',
    '11233311100344',
    '11233311100211',
    '11111111110111',
    '11111111110111',
    '11111111100111',
    '11122111100111',
    '11122111100111',
    '11111111100111',
    '11111111100111',
    '11111111100111',
  ]);
  save(1, {
    name: 'Il prato',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      x >= 11 && h >= 3 ? 'roccia' : h === 2 && x < 9 ? 'fiorito' : h >= 2 ? 'lastre' : x >= 11 ? 'ciottoli' : shore(heights, x, y) ? 'sabbia' : (y === 4 || y === 5) && x < 9 ? 'sentiero' : null,
    ),
    spawn: { x: 1, y: 10 },
    exit: { x: 12, y: 0, requires: 3 },
    fish: [{ x: 4, y: 3 }, { x: 3, y: 7 }, { x: 12, y: 10 }],
    checkpoints: [{ x: 11, y: 5 }],
    breakables: [{ x: 6, y: 9, contains: 'fish' }],
    hints: [
      '{move}: muoviti',
      '{jump}: salta — premi di nuovo in aria per il doppio salto',
      '{scratch}: graffia la cassetta!',
      'Raccogli 3 pesci per aprire la cuccia',
    ],
  });
}

// ---------------- Level 2: Le rocce (dash, crates, enemies)
// Key jump: area B (h3) → area C (h1) across 6 void cells: the double jump reaches 5, the dash is needed.
{
  const heights = parse([
    '553333......1111',
    '553333......1111',
    '333333......1111',
    '333333......1111',
    '333333......1111',
    '333333......1111',
    '12222.......1111',
    '12222.......1111',
    '11111.......1111',
    '11111.......1111',
    '11111.......1111',
    '11111.......1111',
    '11111.......2211',
    '11111.......2223',
  ]);
  save(2, {
    name: 'Le rocce',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h >= 5 ? 'muschio' : y >= 6 && x < 6 && h === 2 ? 'erbaalta' : h >= 2 ? 'roccia' : x >= 12 ? (shore(heights, x, y) ? 'sabbia' : 'ghiaia') : shore(heights, x, y) ? 'sabbia' : null,
    ),
    spawn: { x: 1, y: 12 },
    exit: { x: 15, y: 13, requires: 4 },
    fish: [{ x: 0, y: 0 }, { x: 2, y: 6 }, { x: 15, y: 1 }],
    breakables: [
      { x: 4, y: 1, contains: 'fish' },
      { x: 4, y: 13, contains: 'fish' },
      { x: 3, y: 3, contains: null },
    ],
    checkpoints: [{ x: 5, y: 4 }], // before the big jump: dying in C sends you back here, so no soft-lock
    enemies: [
      { type: 'riccio', path: [[0, 10], [4, 10]], speed: 1.5 },
      { type: 'granchio', path: [[13, 2], [13, 10]], speed: 1.8 },
    ],
    hints: [
      'Sali sulle rocce e poi sulla rupe muschiosa',
      'L\'acqua è troppo larga per il doppio salto...',
      'Salta, doppio salto, poi {dash} per lo scatto!',
      '{scratch}: graffia ricci e granchi',
    ],
  });
}

// ---------------- Level 3: Il ruscello (rafts, brambles, mud, everything)
{
  const heights = parse([
    '.........4444444',
    '.........4444444',
    '................',
    '................',
    '................',
    '111.............',
    '111.............',
    '111.........3333',
    '............3333',
    '............1123',
    '............1112',
    '11111.......1111',
    '11111.......1111',
    '11111.......1111',
    '11111.......1111',
    '11111.......1111',
  ]);
  save(3, {
    name: 'Il ruscello',
    par: 60,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h >= 4 ? 'roccia' : h >= 2 ? 'assi' : x >= 12 ? 'ciottoli' : shore(heights, x, y) ? 'sabbia' : null,
    ),
    spawn: { x: 1, y: 14 },
    exit: { x: 15, y: 0, requires: 5 },
    fish: [{ x: 1, y: 5 }, { x: 15, y: 15 }, { x: 9, y: 1 }, { x: 4, y: 11 }],
    breakables: [
      { x: 2, y: 6, contains: 'fish' },
      { x: 13, y: 8, contains: 'fish' },
    ],
    hazards: [
      { type: 'water', x: 3, y: 13 },
      { type: 'water', x: 3, y: 14 },
      { type: 'spikes', x: 14, y: 12 },
      { type: 'spikes', x: 13, y: 10 },
      { type: 'spikes', x: 10, y: 0 },
      { type: 'water', x: 10, y: 1 },
    ],
    checkpoints: [{ x: 13, y: 14 }, { x: 14, y: 1 }],
    enemies: [
      { type: 'granchio', path: [[12, 15], [15, 15], [15, 13]], speed: 1.6 },
      { type: 'rana', path: [[9, 0], [9, 1]], speed: 0.8 }, // guards the fish behind the thistles
    ],
    platforms: [
      { w: 1, d: 1, z: 1, path: [[5, 13], [11, 13]], speed: 1.3 },
      // Top flush with the deck (h3): walk on, ride north, hop +1 onto the rocks (h4).
      { w: 2, d: 1, z: 3, path: [[12, 6], [12, 2]], speed: 1 },
    ],
    hints: ['Le zattere ti trasportano: aspettale!', 'Attento a rovi, cardi e fango'],
  });
}

// ---------------- Level 4: La radura (bouncy mushrooms)
// Mossy cliff (h5, top-left) and rock spire (h7, right) are +4 above where you stand: only a mushroom
// bounce with jump held + a double jump gets there. From the cliff a double jump over a 2-cell
// gap reaches the high shelf (h7) with the kennel.
{
  const heights = parse([
    '5555..777.......',
    '5555..777.......',
    '5555............',
    '5555.........777',
    '1111111111111777',
    '1111111111111777',
    '1111111111111777',
    '1111111113333311',
    '1111222113333311',
    '1111222113333311',
    '1111111113333311',
    '1111111113333311',
    '1111111111111111',
    '1111111111111111',
  ]);
  save(4, {
    name: 'La radura',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h === 5 ? 'muschio' : h >= 7 ? 'roccia' : h === 3 ? 'erbaalta' : h === 2 ? 'fiorito' : shore(heights, x, y) ? 'sabbia' : y === 12 || y === 13 ? 'sentiero' : null,
    ),
    spawn: { x: 1, y: 12 },
    exit: { x: 7, y: 0, requires: 6 },
    cushions: [{ x: 2, y: 5 }, { x: 13, y: 7 }],
    fish: [{ x: 1, y: 1 }, { x: 8, y: 1 }, { x: 14, y: 4 }, { x: 10, y: 9 }, { x: 6, y: 13 }, { x: 15, y: 13 }],
    breakables: [{ x: 3, y: 9, contains: 'fish' }],
    checkpoints: [{ x: 9, y: 8 }, { x: 0, y: 2 }],
    hazards: [{ type: 'spikes', x: 6, y: 5 }, { type: 'spikes', x: 7, y: 5 }],
    enemies: [
      { type: 'riccio', path: [[4, 12], [8, 12]], speed: 1.5 },
      { type: 'rana', path: [[9, 11], [12, 11]], speed: 1.2 },
    ],
    hints: [
      'I funghi fanno rimbalzare: saltaci sopra!',
      'Tieni premuto {jump} sul fungo, poi doppio salto: arrivi in cima alla rupe',
    ],
  });
}
console.log('levels written');
