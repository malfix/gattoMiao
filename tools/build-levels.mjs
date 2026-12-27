// Level authoring helper: `node tools/build-levels.mjs` rewrites public/levels/level{1..27}.json.
// The JSON files are what the game loads; edit maps here and regenerate, or edit the JSON directly
// (but then do not regenerate, or your edits are overwritten). `npm test` checks every level is beatable.
// Map rows: one char per cell, digit = column height, '.' = water (void).
// Tiles: surface material per cell (null = default: prato at h1, roccia above). Low cells on the
// shore become sand automatically (see `shore`).
// Hints may use {move} {up} {down} {left} {right} {jump} {dash} {scratch} {pause}: the game shows the player's keys.
import { writeFileSync } from 'node:fs';
import { withLife } from './life.mjs';

const parse = (rows) => rows.map((r) => [...r.replace(/\s/g, '')].map((c) => (c === '.' ? 0 : Number(c))));
const fmt = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, s) => `[${s.replace(/\s+/g, ' ')}]`);
const tilesBy = (heights, fn) => heights.map((row, y) => row.map((h, x) => fn(x, y, h)));
// True for a height-1 cell next to water (4-neighbours, map edge excluded).
const shore = (heights, x, y) =>
  heights[y][x] === 1 && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => heights[y + dy]?.[x + dx] === 0);
const save = (n, lvl) => writeFileSync(new URL(`../public/levels/level${n}.json`, import.meta.url), fmt(withLife(n, lvl)) + '\n');

// ---------------- Level 1: Il prato (tutorial)
{
  const heights = parse([
    '11111111100444..11111122',
    '11111111100444..11111122',
    '11233311100344..11221122',
    '11233311100211..11221111',
    '11111111110111..11111111',
    '11111111110111..11111111',
    '11111111100111.....11111',
    '11122111100111..1111.111',
    '11122111100111..1111.111',
    '11111111100111..113311..',
    '11111111100111..113311..',
    '11111111100111..111111..',
  ]);
  save(1, {
    name: 'Il prato',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      x >= 11 && x <= 13 && h >= 3 ? 'roccia' : x >= 16 && h === 3 ? 'muschio' : x >= 16 && h === 2 ? 'fiorito' : h === 2 && x < 9 ? 'fiorito' : h >= 2 ? 'lastre' : x >= 11 ? 'ciottoli' : shore(heights, x, y) ? 'sabbia' : (y === 4 || y === 5) && x < 9 ? 'sentiero' : null,
    ),
    bell: { x: 5, y: 2 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 12, y: 0, requires: 5 },
    fish: [{ x: 4, y: 3 }, { x: 3, y: 7 }, { x: 12, y: 10 }, { x: 22, y: 1 }, { x: 18, y: 9 }],
    checkpoints: [{ x: 11, y: 5 }, { x: 16, y: 5 }],
    breakables: [{ x: 6, y: 9, contains: 'fish' }, { x: 17, y: 4, contains: 'fish' }],
    hints: [
      '{move}: muoviti',
      '{jump}: salta — premi di nuovo in aria per il doppio salto',
      '{scratch}: graffia la cassetta!',
      'Raccogli 5 pesci per aprire la cuccia: due sono oltre il canale',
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
    '............3333',
    '............3333',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '........11111111',
    '........11111111',
    '........11111111',
    '........11111111',
  ]);
  save(2, {
    name: 'Le rocce',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h >= 5 ? 'muschio' : y >= 6 && x < 6 && h === 2 ? 'erbaalta' : h >= 2 ? 'roccia' : x >= 12 ? (shore(heights, x, y) ? 'sabbia' : 'ghiaia') : shore(heights, x, y) ? 'sabbia' : null,
    ),
    bell: { x: 1, y: 1 }, // secret
    spawn: { x: 1, y: 12 },
    exit: { x: 9, y: 24, requires: 6 },
    fish: [{ x: 0, y: 0 }, { x: 2, y: 6 }, { x: 15, y: 1 }, { x: 11, y: 23 }, { x: 14, y: 25 }],
    breakables: [
      { x: 4, y: 1, contains: 'fish' },
      { x: 4, y: 13, contains: 'fish' },
      { x: 3, y: 3, contains: null },
      { x: 15, y: 15, contains: 'fish' },
    ],
    checkpoints: [{ x: 5, y: 4 }], // C and D are one-way: a checkpoint there would soft-lock the fish of A and B // before the big jump: dying in C sends you back here, so no soft-lock
    enemies: [
      { type: 'riccio', path: [[0, 10], [4, 10]], speed: 1.5 },
      { type: 'granchio', path: [[13, 2], [13, 10]], speed: 1.8 },
      { type: 'riccio', path: [[8, 22], [15, 22]], speed: 1.4 },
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
    '.........4444444......4444',
    '.........4444444......4444',
    '......................4444',
    '......................4444',
    '......................4444',
    '111...................4444',
    '111.......................',
    '111.........3333..........',
    '............3333..........',
    '............1123..........',
    '............1112..........',
    '11111.......1111..........',
    '11111.......1111..........',
    '11111.......1111..........',
    '11111.......1111..........',
    '11111.......1111..........',
  ]);
  save(3, {
    name: 'Il ruscello',
    par: 70,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h >= 4 && x >= 22 ? 'muschio' : h >= 4 ? 'roccia' : h >= 2 ? 'assi' : x >= 12 ? 'ciottoli' : shore(heights, x, y) ? 'sabbia' : null,
    ),
    bell: { x: 15, y: 9 }, // secret
    spawn: { x: 1, y: 14 },
    exit: { x: 24, y: 0, requires: 7 },
    fish: [{ x: 1, y: 5 }, { x: 15, y: 15 }, { x: 9, y: 1 }, { x: 4, y: 11 }, { x: 24, y: 2 }, { x: 25, y: 5 }],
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
      { type: 'spikes', x: 23, y: 4 },
    ],
    checkpoints: [{ x: 13, y: 14 }, { x: 14, y: 1 }],
    enemies: [
      { type: 'granchio', path: [[12, 15], [15, 15], [15, 13]], speed: 1.6 },
      { type: 'rana', path: [[9, 0], [9, 1]], speed: 0.8 }, // guards the fish behind the thistles
      { type: 'granchio', path: [[22, 3], [25, 3]], speed: 1.5 },
    ],
    platforms: [
      { w: 1, d: 1, z: 1, path: [[5, 13], [11, 13]], speed: 1.3 },
      // Top flush with the deck (h3): walk on, ride north, hop +1 onto the rocks (h4).
      { w: 2, d: 1, z: 3, path: [[12, 6], [12, 2]], speed: 1 },
      // From the rocks (h4) east to island E: top flush with both.
      { w: 2, d: 1, z: 4, path: [[16, 1], [20, 1]], speed: 1.2 },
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
    '1111111111111111',
    '1111111111155555',
    '1111111111155555',
    '1111111111155555',
    '1111222111155555',
    '1111222111111111',
    '1111111111111111',
    '1111111111111111',
  ]);
  save(4, {
    name: 'La radura',
    mood: 'tramonto',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h === 5 && y >= 14 ? 'roccia' : h === 5 ? 'muschio' : h >= 7 ? 'roccia' : h === 3 ? 'erbaalta' : h === 2 ? 'fiorito' : shore(heights, x, y) ? 'sabbia' : y === 12 || y === 13 ? 'sentiero' : null,
    ),
    bell: { x: 15, y: 6 }, // secret
    spawn: { x: 1, y: 12 },
    exit: { x: 7, y: 0, requires: 8 },
    cushions: [{ x: 2, y: 5 }, { x: 13, y: 7 }, { x: 9, y: 16 }],
    fish: [{ x: 1, y: 1 }, { x: 8, y: 1 }, { x: 14, y: 4 }, { x: 10, y: 9 }, { x: 6, y: 13 }, { x: 15, y: 13 }, { x: 13, y: 16 }, { x: 14, y: 18 }, { x: 5, y: 18 }],
    breakables: [{ x: 3, y: 9, contains: 'fish' }],
    checkpoints: [{ x: 9, y: 8 }, { x: 0, y: 2 }, { x: 8, y: 14 }],
    hazards: [{ type: 'spikes', x: 6, y: 5 }, { type: 'spikes', x: 7, y: 5 }],
    enemies: [
      { type: 'riccio', path: [[4, 12], [8, 12]], speed: 1.5 },
      { type: 'rana', path: [[9, 11], [12, 11]], speed: 1.2 },
      { type: 'riccio', path: [[0, 19], [3, 19]], speed: 1.3 },
    ],
    hints: [
      'I funghi fanno rimbalzare: saltaci sopra!',
      'Tieni premuto {jump} sul fungo, poi doppio salto: arrivi in cima alla rupe',
    ],
  });
}

// Plank (crumble) helper: one per cell from (x0, y0) to (x1, y1) along a row or column, top at z.
const planks = (x0, y0, x1, y1, z) => {
  const out = [];
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) out.push({ x, y, z });
  return out;
};
const cellsLine = (x0, y0, x1, y1) => planks(x0, y0, x1, y1, 0).map(({ x, y }) => [x, y]);

// ---------------- Level 5: Le assi vecchie (crumbling planks)
// The islands are too far apart to jump (> 6 void cells): only the old planks bridge them, and
// they give way half a second after you step on them. From island B a staircase of planks climbs
// over the water (+1 per step) to the high rock with the kennel (h4).
{
  const heights = parse([
    '..................4444',
    '..................4444',
    '..................4444',
    '............1111..4444',
    '1111........1111......',
    '1111........1111......',
    '1111........1111......',
    '1111........1111......',
    '1111........1111......',
    '1111........1111......',
    '1111........1111......',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '111111........1111....',
    '111111........1111....',
    '111111........1111....',
    '111111........1111....',
  ]);
  save(5, {
    name: 'Le assi vecchie',
    mood: 'alba',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 4 ? 'roccia' : x >= 12 ? (shore(heights, x, y) ? 'sabbia' : 'ghiaia') : shore(heights, x, y) ? 'sabbia' : null)),
    bell: { x: 21, y: 3 }, // secret
    spawn: { x: 1, y: 9 },
    exit: { x: 20, y: 1, requires: 6 },
    fish: [{ x: 1, y: 5 }, { x: 8, y: 7, z: 1 }, { x: 14, y: 9 }, { x: 16, y: 0, z: 4 }, { x: 2, y: 19 }, { x: 16, y: 20 }, { x: 9, y: 19, z: 1 }],
    breakables: [{ x: 3, y: 10, contains: 'fish' }],
    checkpoints: [{ x: 13, y: 6 }, { x: 15, y: 19 }],
    crumbles: [
      ...planks(4, 7, 11, 7, 1),
      // Staircase from B (13,3) up to the rock: z 2, 3, 4, then east along y 0.
      { x: 13, y: 2, z: 2 },
      { x: 13, y: 1, z: 3 },
      ...planks(13, 0, 17, 0, 4),
      // South: from A down to island F, then east to island G.
      ...planks(1, 11, 1, 17, 1),
      ...planks(6, 19, 13, 19, 1),
    ],
    hazards: [{ type: 'spikes', x: 15, y: 6 }],
    enemies: [
      { type: 'granchio', path: [[12, 8], [15, 8]], speed: 1.4 },
      { type: 'rana', path: [[14, 21], [17, 21]], speed: 1 },
    ],
    hints: ['Le assi vecchie scricchiolano: non fermarti!', 'Crollano mezzo secondo dopo che ci sali, poi tornano'],
  });
}

// ---------------- Level 6: Il mulino (levers, bridges, palisades)
// The river (7 cells) is too wide: the lever on the start island raises a plank bridge. On island B
// a rock wall (h4) closes the north garden; its only way in is a palisade, lowered by the lever
// on top of the rocky outcrop (h3).
{
  const heights = parse([
    '............4111114',
    '............4111114',
    '............4112114',
    '............4111114',
    '............4111114',
    '............4111114',
    '............4441444',
    '.............11111.',
    '111111.......11111.',
    '111111.......12311.',
    '111111.......12311.',
    '111111.......11111.',
    '111111.......11111.',
    '111111.......11111.',
    '...................',
    '...................',
    '...................',
    '...................',
    '...................',
    '...................',
    '...................',
    '11114444...........',
    '11111114...........',
    '11114114...........',
    '11114444...........',
    '11111111...........',
  ]);
  save(6, {
    name: 'Il mulino',
    par: 55,
    heights,
    tiles: tilesBy(heights, (x, y, h) =>
      h >= 4 ? 'roccia' : h === 3 ? 'muschio' : h === 2 ? 'lastre' : y <= 5 || (y >= 22 && x >= 5 && x <= 6) ? 'fiorito' : x >= 13 ? 'sentiero' : shore(heights, x, y) ? 'sabbia' : null,
    ),
    bell: { x: 17, y: 0 }, // secret
    spawn: { x: 1, y: 12 },
    exit: { x: 15, y: 2, requires: 7 },
    fish: [{ x: 0, y: 8 }, { x: 5, y: 13 }, { x: 17, y: 12 }, { x: 15, y: 10 }, { x: 13, y: 0 }, { x: 17, y: 4 }, { x: 5, y: 22 }, { x: 6, y: 23 }, { x: 2, y: 24 }],
    switches: [
      { x: 4, y: 10, bridge: cellsLine(6, 10, 12, 10) },
      { x: 15, y: 9, gate: [[16, 6]] },
      { x: 3, y: 12, bridge: cellsLine(2, 14, 2, 20) },
      { x: 1, y: 25, gate: [[4, 22]] },
    ],
    checkpoints: [{ x: 14, y: 12 }, { x: 2, y: 22 }],
    enemies: [
      { type: 'riccio', path: [[13, 7], [17, 7]], speed: 1.3 },
      { type: 'granchio', path: [[0, 23], [3, 23]], speed: 1.4 },
      { type: 'rana', path: [[13, 3], [17, 3]], speed: 1 },
    ],
    hints: ['{scratch}: graffia la leva!', 'Le leve alzano ponti e abbassano palizzate'],
  });
}

// ---------------- Level 7: Il passo del vento (gusts)
// Narrow causeways over the water, swept by gusts across them: walk in the lulls (the leaves stir
// just before a gust), or brace against it.
{
  const heights = parse([
    '............222222......2222',
    '............2222222222222222',
    '............222222......2222',
    '...............1........2222',
    '...............1........2222',
    '...............1............',
    '...............1............',
    '...............1............',
    '.............11111..........',
    '.............11111..........',
    '1111.........11111..........',
    '1111111111111.1111..........',
    '1111.........11111..........',
    '1111.........11111..........',
  ]);
  save(7, {
    name: 'Il passo del vento',
    mood: 'nuvole',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 2 && y === 1 && x >= 18 && x <= 23 ? 'assi' : h >= 2 ? 'lastre' : y === 11 && x >= 4 && x <= 12 ? 'assi' : x === 15 && y <= 7 ? 'assi' : shore(heights, x, y) ? 'sabbia' : null)),
    bell: { x: 12, y: 2 }, // secret
    spawn: { x: 1, y: 12 },
    exit: { x: 26, y: 2, requires: 7 },
    fish: [{ x: 0, y: 10 }, { x: 8, y: 11 }, { x: 15, y: 5 }, { x: 13, y: 0 }, { x: 17, y: 13 }, { x: 21, y: 1 }, { x: 26, y: 4 }],
    breakables: [{ x: 17, y: 9, contains: 'fish' }],
    checkpoints: [{ x: 14, y: 12 }, { x: 13, y: 1 }],
    winds: [
      // Across the first causeway, towards the camera.
      { x: 5, y: 9, w: 7, d: 5, dx: 0, dy: 1, strength: 3.4, on: 1.6, off: 1.8 },
      // Across the north causeway, to the left.
      { x: 13, y: 3, w: 5, d: 5, dx: -1, dy: 0, strength: 3.2, on: 1.4, off: 1.6 },
      // Across the east causeway, towards the camera.
      { x: 18, y: 0, w: 6, d: 3, dx: 0, dy: 1, strength: 3.2, on: 1.5, off: 1.5 },
    ],
    enemies: [
      { type: 'riccio', path: [[14, 10], [17, 10]], speed: 1.2 },
      { type: 'rana', path: [[24, 3], [27, 3]], speed: 1 },
    ],
    hints: ['Il vento soffia a raffiche: le foglie ti avvisano', 'Attraversa nella pausa, o punta i piedi controvento'],
  });
}

// ---------------- Level 8: Lo stagno ghiacciato (ice, mud, and everything)
// A frozen pond with holes (ice keeps you sliding), a muddy lane where the crab is faster than
// you, the north rocks with a lever that raises a windswept bridge to the kennel, and an
// optional plank causeway to a fish island.
{
  const heights = parse([
    '111.....2222222.........222',
    '111.....2222222.........222',
    '111.....2222222.........222',
    '111.....2222222.........222',
    '..........111..............',
    '..........111..............',
    '..........111..............',
    '..........111..............',
    '..........111..............',
    '.....1111111111............',
    '.....1111111111............',
    '.....111..11111............',
    '111111111111111............',
    '11111111111..11............',
    '1111111111111111...........',
    '11111..........1...........',
    '11111......................',
    '111111111111111............',
    '111111111111111............',
    '111111..1111111............',
    '111111111111111............',
    '1111111111..111............',
    '111111111111111............',
    '111111111111111............',
  ]);
  const holes = new Set(['8,11', '9,11', '11,13', '12,13']);
  const rink = (x, y) => y >= 17 && x >= 3;
  save(8, {
    name: 'Lo stagno ghiacciato',
    mood: 'gelo',
    par: 45,
    heights,
    tiles: tilesBy(heights, (x, y, h) => {
      if (h === 0) return null;
      if (y <= 3) return x <= 2 ? 'muschio' : 'roccia';
      if (y >= 4 && y <= 8) return 'fango';
      if ((x >= 5 && y >= 9 && y <= 15) || rink(x, y)) return holes.has(`${x},${y}`) ? null : 'ghiaccio';
      return shore(heights, x, y) ? 'sabbia' : null;
    }),
    bell: { x: 0, y: 3 }, // secret
    spawn: { x: 1, y: 13 },
    exit: { x: 25, y: 1, requires: 8 },
    fish: [{ x: 6, y: 10 }, { x: 13, y: 14 }, { x: 11, y: 5 }, { x: 13, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 8, z: 1 }, { x: 15, y: 15 }, { x: 8, y: 19 }, { x: 13, y: 21 }],
    crumbles: planks(1, 4, 1, 11, 1),
    switches: [{ x: 9, y: 1, bridge: cellsLine(15, 2, 23, 2) }],
    checkpoints: [{ x: 11, y: 8 }, { x: 12, y: 2 }, { x: 2, y: 16 }],
    enemies: [
      { type: 'granchio', path: [[10, 6], [12, 6]], speed: 1.5 },
      { type: 'rana', path: [[5, 12], [9, 12]], speed: 1 },
      { type: 'riccio', path: [[8, 3], [13, 3]], speed: 1.3 },
      { type: 'rana', path: [[4, 22], [12, 22]], speed: 1 },
    ],
    winds: [{ x: 15, y: 0, w: 9, d: 4, dx: 0, dy: -1, strength: 2.4, on: 1.2, off: 2 }],
    hints: ['Sul ghiaccio si scivola: frena in anticipo!', 'Nel fango sei lento: il granchio no'],
  });
}
// ---------------- Level 9: Il faro (the seagull boss)
// A round arena: the seagull circles dropping stones on you, then dives at a marked spot and stays
// dazed for a moment: scratch it then. Three hits and the path to the lighthouse terrace opens.
{
  const heights = parse([
    '......2222......',
    '......2222......',
    '....11111111....',
    '...1111111111...',
    '..113111111311..',
    '..112111111211..',
    '..111111111111..',
    '..111111111111..',
    '..111111111111..',
    '..111211112111..',
    '...1111111111...',
    '....11111111....',
    '.......11.......',
    '.......11.......',
    '......1111......',
    '......1111......',
  ]);
  save(9, {
    name: 'Il faro',
    mood: 'tramonto',
    par: 60,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (y <= 1 ? 'lastre' : h >= 3 ? 'roccia' : h === 2 ? 'ciottoli' : y >= 12 ? 'assi' : shore(heights, x, y) ? 'sabbia' : 'prato')),
    bell: { x: 4, y: 4 }, // secret
    spawn: { x: 7, y: 14 },
    exit: { x: 7, y: 0, requires: 3 },
    boss: { x: 7, y: 7, radius: 3.5 },
    fish: [{ x: 3, y: 7 }, { x: 12, y: 7 }, { x: 11, y: 4 }, { x: 7, y: 9 }, { x: 8, y: 3 }],
    checkpoints: [{ x: 7, y: 11 }],
    hints: ['Il gabbiano lancia sassi: non stare fermo!', 'Quando si tuffa resta stordito: graffialo!'],
  });
}
// ================================================================ World 2: Il bosco d'autunno
// Autumn: leaf-covered grass, moss on the high ground, rock above. Every level adds a mechanic:
// moving mushrooms, pressure plates, updrafts, the tide.
const autumn = (heights, x, y, h) => (h >= 6 ? 'roccia' : h >= 3 ? 'muschio' : h === 2 ? 'ciottoli' : shore(heights, x, y) ? 'sabbia' : 'foglie');
const updraft = (x, y, w, d, up, on = 2.2, off = 1.4) => ({ x, y, w, d, dx: 0, dy: 0, strength: 1, on, off, up });

// ---------------- Level 10: Il sentiero delle foglie (moving mushroom)
{
  const heights = parse([
    '555555..333333..',
    '555555..333333..',
    '555555..333333..',
    '........333333..',
    '111111..........',
    '111111..........',
    '111111..........',
    '111111..........',
    '111111..........',
    '111111..........',
    '111111..........',
    '111111..........',
  ]);
  save(10, {
    name: 'Il sentiero delle foglie',
    mood: 'autunno',
    par: 20,
    heights,
    tiles: tilesBy(heights, (x, y, h) => autumn(heights, x, y, h)),
    bell: { x: 13, y: 3 }, // secret
    spawn: { x: 2, y: 9 },
    exit: { x: 12, y: 0, requires: 4 },
    fish: [{ x: 1, y: 8 }, { x: 4, y: 10 }, { x: 2, y: 1 }, { x: 4, y: 0 }, { x: 11, y: 2 }],
    checkpoints: [{ x: 0, y: 2 }],
    movingCushions: [{ path: [[1, 4], [4, 4]], speed: 1.2 }],
    enemies: [{ type: 'rana', path: [[1, 6], [4, 6]], speed: 1 }],
    hints: ['Un fungo che cammina! Saltaci sopra quando passa', 'Tieni premuto il salto sul fungo per arrivare in cima'],
  });
}

// ---------------- Level 11: I funghi danzanti (two moving mushrooms, a crab)
{
  const heights = parse([
    '55555999.........',
    '55555999.........',
    '55555999.........',
    '55555999.........',
    '55555............',
    '55555............',
    '55555.....1111111',
    '..........1111111',
    '11111.....1111111',
    '11111.....1111111',
    '11111.....1111111',
    '11111.....1111111',
    '11111.....1111111',
    '11111.....1111111',
  ]);
  save(11, {
    name: 'I funghi danzanti',
    mood: 'autunno',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => autumn(heights, x, y, h)),
    bell: { x: 16, y: 6 }, // secret
    spawn: { x: 2, y: 12 },
    exit: { x: 6, y: 0, requires: 5 },
    fish: [{ x: 2, y: 10 }, { x: 13, y: 8 }, { x: 16, y: 13 }, { x: 1, y: 5 }, { x: 2, y: 0 }, { x: 7, y: 3 }],
    checkpoints: [{ x: 0, y: 4 }],
    movingCushions: [
      { path: [[0, 8], [4, 8]], speed: 1.3 },
      { path: [[4, 0], [4, 3]], speed: 1 },
    ],
    enemies: [{ type: 'granchio', path: [[11, 10], [15, 10]], speed: 1.5 }],
    hints: ['Due funghi: il secondo ti porta sulla rupe più alta'],
  });
}

// ---------------- Level 12: Il mulino ad acqua (pressure plates)
{
  const heights = parse([
    '.............411114',
    '.............411114',
    '.............411114',
    '.............411114',
    '.............441444',
    '.............111111',
    '111111.......111111',
    '111111.......111111',
    '111111.......111111',
    '111111.......111111',
    '111111.......111111',
    '111111.......111111',
  ]);
  save(12, {
    name: 'Il mulino ad acqua',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 4 ? 'roccia' : y <= 3 && x >= 14 ? 'fiorito' : x >= 13 ? 'sentiero' : autumn(heights, x, y, h))),
    bell: { x: 14, y: 3 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 16, y: 1, requires: 5 },
    fish: [{ x: 1, y: 7 }, { x: 3, y: 10 }, { x: 17, y: 10 }, { x: 14, y: 6 }, { x: 14, y: 1 }, { x: 17, y: 2 }],
    plates: [
      { x: 4, y: 8, time: 6, bridge: cellsLine(6, 8, 12, 8), gate: [] },
      { x: 16, y: 9, time: 6, bridge: [], gate: [[15, 4]] },
    ],
    checkpoints: [{ x: 17, y: 6 }],
    enemies: [{ type: 'granchio', path: [[13, 11], [18, 11]], speed: 1.4 }],
    hints: ['Le pedane funzionano solo per qualche secondo: corri!', 'Ripremi la pedana per far ripartire il tempo'],
  });
}

// ---------------- Level 13: La gola del vento (updrafts)
{
  const heights = parse([
    '444444.7777.....',
    '444444.7777.....',
    '444444.7777.....',
    '444444.7777.....',
    '444444..........',
    '444444..........',
    '444444..........',
    '................',
    '111111..........',
    '111111....111111',
    '111111....111111',
    '111111....111111',
    '111111....111111',
    '111111....111111',
  ]);
  save(13, {
    name: 'La gola del vento',
    mood: 'nuvole',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => autumn(heights, x, y, h)),
    bell: { x: 15, y: 9 }, // secret
    spawn: { x: 3, y: 12 },
    exit: { x: 8, y: 0, requires: 4 },
    fish: [{ x: 4, y: 12 }, { x: 12, y: 10 }, { x: 15, y: 13 }, { x: 1, y: 3 }, { x: 9, y: 2 }],
    checkpoints: [{ x: 0, y: 5 }],
    winds: [updraft(1, 8, 2, 2, 4), updraft(4, 1, 2, 2, 7)],
    enemies: [{ type: 'riccio', path: [[10, 11], [15, 11]], speed: 1.3 }],
    hints: ['Le foglie che salgono sono una corrente: entraci e ti solleva', 'In cima usa il doppio salto per raggiungere il bordo'],
  });
}

// ---------------- Level 14: La palude (the tide)
{
  const heights = parse([
    '222111111111111333',
    '222111111111111333',
    '222111221111111333',
    '111111221112211111',
    '111111111112211111',
    '112211111111111221',
    '112211111111111221',
    '111111112211111111',
    '111111112211111111',
    '122111111111112211',
    '122111111111112211',
    '111111111111111111',
    '222111111111111111',
    '222111111111111111',
  ]);
  const mud = new Set(['4,3', '5,3', '4,4', '5,4', '12,7', '13,7', '12,8', '6,11', '7,11', '8,11']);
  save(14, {
    name: 'La palude',
    mood: 'autunno',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 3 ? 'roccia' : h === 2 ? 'muschio' : mud.has(`${x},${y}`) ? 'fango' : 'foglie')),
    bell: { x: 17, y: 1 }, // secret
    spawn: { x: 1, y: 12 },
    exit: { x: 16, y: 0, requires: 4 },
    fish: [{ x: 7, y: 2 }, { x: 3, y: 5 }, { x: 9, y: 7 }, { x: 15, y: 5 }, { x: 14, y: 9 }],
    checkpoints: [{ x: 1, y: 9 }, { x: 11, y: 3 }],
    tide: { dry: 4.5, wet: 3 },
    enemies: [{ type: 'rana', path: [[3, 11], [10, 11]], speed: 1 }],
    hints: ['Arriva la marea: quando l’acqua sale, resta sui dossi!', 'Il fango ti rallenta: occhio ai tempi'],
  });
}

// ---------------- Level 15: Il vecchio ponte (planks and a plate)
{
  const heights = parse([
    '.......................3333',
    '.......................3333',
    '...........................',
    '............1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111.......1111',
    '11111.......1111...........',
    '...........................',
  ]);
  save(15, {
    name: 'Il vecchio ponte',
    mood: 'autunno',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 3 ? 'muschio' : x >= 12 && x <= 15 ? 'assi' : autumn(heights, x, y, h))),
    bell: { x: 26, y: 1 }, // secret
    spawn: { x: 1, y: 8 },
    exit: { x: 24, y: 0, requires: 4 },
    fish: [{ x: 1, y: 5 }, { x: 3, y: 9 }, { x: 8, y: 7, z: 1 }, { x: 14, y: 4 }, { x: 25, y: 8 }],
    crumbles: planks(5, 7, 11, 7, 1),
    plates: [{ x: 13, y: 9, time: 5, bridge: cellsLine(16, 6, 22, 6), gate: [] }],
    checkpoints: [{ x: 14, y: 5 }],
    enemies: [{ type: 'riccio', path: [[12, 10], [15, 10]], speed: 1.2 }],
    hints: ['Assi vecchie e una pedana a tempo: niente esitazioni'],
  });
}

// ---------------- Level 16: La cascata (updraft and a moving mushroom)
{
  const heights = parse([
    '5555558888..33333',
    '5555558888..33333',
    '5555558888..33333',
    '5555558888..33333',
    '555555......33333',
    '555555......33333',
    '555555......33333',
    '555555...........',
    '.................',
    '111111....1111111',
    '111111....1111111',
    '111111....1111111',
    '111111....1111111',
    '111111....1111111',
  ]);
  save(16, {
    name: 'La cascata',
    par: 35,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 8 ? 'roccia' : h === 5 ? 'muschio' : h === 3 ? 'ciottoli' : autumn(heights, x, y, h))),
    bell: { x: 16, y: 6 }, // secret
    spawn: { x: 2, y: 12 },
    exit: { x: 14, y: 0, requires: 5 },
    fish: [{ x: 2, y: 11 }, { x: 13, y: 10 }, { x: 16, y: 13 }, { x: 1, y: 4 }, { x: 8, y: 2 }, { x: 15, y: 5 }],
    checkpoints: [{ x: 0, y: 6 }, { x: 12, y: 5 }],
    movingCushions: [{ path: [[0, 9], [5, 9]], speed: 1.3 }],
    winds: [updraft(3, 1, 2, 2, 8, 2.4, 1.2)],
    enemies: [{ type: 'granchio', path: [[11, 11], [16, 11]], speed: 1.5 }],
    hints: ['Fungo, poi corrente: sali fino in cima alla cascata'],
  });
}

// ---------------- Level 17: La laguna (tide and a raft)
{
  const heights = parse([
    '...............33333',
    '...............33333',
    '...............33333',
    '...............33333',
    '...............33333',
    '.....111111111......',
    '.....1111111113.....',
    '.....111111111......',
    '22222111211111......',
    '22222111111111......',
    '22222111111211......',
    '22222111111111......',
    '22222111111111......',
  ]);
  save(17, {
    name: 'La laguna',
    mood: 'tramonto',
    par: 50,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 3 ? 'roccia' : h === 2 ? 'muschio' : 'foglie')),
    bell: { x: 19, y: 4 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 17, y: 0, requires: 5 },
    fish: [{ x: 1, y: 9 }, { x: 8, y: 8 }, { x: 11, y: 10 }, { x: 6, y: 6 }, { x: 13, y: 12 }, { x: 18, y: 2 }],
    checkpoints: [{ x: 0, y: 12 }, { x: 16, y: 4 }],
    tide: { dry: 5, wet: 2.5 },
    platforms: [{ w: 1, d: 1, z: 3, path: [[14, 5], [14, 0]], speed: 1 }],
    enemies: [{ type: 'rana', path: [[6, 11], [12, 11]], speed: 1 }],
    hints: ['La zattera parte dallo scoglio: arrivaci prima della marea'],
  });
}

// ---------------- Level 18: La quercia (the crow)
{
  const heights = parse([
    '......2222......',
    '......2222......',
    '....11111111....',
    '...1111111111...',
    '..441111111144..',
    '..441111111144..',
    '..111111111111..',
    '..111111111111..',
    '..111111111111..',
    '..111111111111..',
    '...1111111111...',
    '....11111111....',
    '.......11.......',
    '.......11.......',
    '......1111......',
    '......1111......',
  ]);
  save(18, {
    name: 'La quercia',
    mood: 'autunno',
    par: 65,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (y <= 1 ? 'lastre' : h >= 4 ? 'muschio' : y >= 12 ? 'assi' : shore(heights, x, y) ? 'sabbia' : 'foglie')),
    bell: { x: 12, y: 4 }, // secret
    spawn: { x: 7, y: 14 },
    exit: { x: 7, y: 0, requires: 4 },
    boss: { x: 7, y: 7, radius: 3.5, kind: 'corvo' },
    fish: [{ x: 2, y: 4 }, { x: 13, y: 5 }, { x: 7, y: 9 }, { x: 5, y: 8 }, { x: 10, y: 8 }],
    checkpoints: [{ x: 7, y: 11 }],
    winds: [updraft(4, 4, 1, 2, 4), updraft(11, 4, 1, 2, 4)],
    hints: ['Il corvo è più veloce del gabbiano', 'Le correnti portano ai rami alti'],
  });
}
// ================================================================ World 3: La città dei canali
// Rooftops over the canals: clay roof tiles (slippery), plastered walls, wooden docks. New: tiles,
// chimney smoke (updrafts), tightropes, rival cats.
const city = (heights, x, y, h) => (h >= 5 ? 'lastre' : h >= 2 ? 'tegole' : 'assi');
const smoke = (x, y, w, d, up, on = 2, off = 1.5) => ({ x, y, w, d, dx: 0, dy: 0, strength: 1, on, off, up, smoke: true });

// ---------------- Level 19: I tetti rossi (slippery roof tiles)
{
  const heights = parse([
    '...........44444..',
    '...........44444..',
    '...........44444..',
    '...........44444..',
    '.....3333.........',
    '.....3333.........',
    '.....3333...22222.',
    '............22222.',
    '111.........22222.',
    '111...............',
    '111..2222.........',
    '111..2222.........',
  ]);
  save(19, {
    name: 'I tetti rossi',
    mood: 'tramonto',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => city(heights, x, y, h)),
    bell: { x: 16, y: 8 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 13, y: 1, requires: 4 },
    fish: [{ x: 7, y: 11 }, { x: 6, y: 5 }, { x: 15, y: 7 }, { x: 11, y: 0 }, { x: 0, y: 8 }],
    checkpoints: [{ x: 8, y: 4 }],
    hints: ['Le tegole scivolano: frena prima del bordo!'],
  });
}

// ---------------- Level 20: I comignoli (chimney smoke)
{
  const heights = parse([
    '44444.7777......',
    '44444.7777......',
    '44444.7777......',
    '................',
    '222222..........',
    '222222..........',
    '222222..1111111.',
    '222222..1111111.',
    '........1111111.',
    '........1111111.',
  ]);
  save(20, {
    name: 'I comignoli',
    mood: 'nuvole',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => city(heights, x, y, h)),
    bell: { x: 14, y: 6 }, // secret
    spawn: { x: 1, y: 6 },
    exit: { x: 7, y: 0, requires: 4 },
    fish: [{ x: 1, y: 7 }, { x: 14, y: 9 }, { x: 10, y: 6 }, { x: 0, y: 0 }, { x: 9, y: 2 }],
    checkpoints: [{ x: 1, y: 1 }],
    winds: [smoke(4, 4, 2, 2, 4), smoke(3, 0, 2, 2, 7)],
    enemies: [{ type: 'gatto', path: [[8, 8], [14, 8]], speed: 1.4 }],
    hints: ['Il fumo dei comignoli ti solleva: entraci quando sbuffa', 'Un gatto rivale! Graffialo due volte'],
  });
}

// ---------------- Level 21: Funamboli (tightropes)
{
  const heights = parse([
    '3333........3333',
    '3333........3333',
    '3333........3333',
    '3333........3333',
    '3333........3333',
    '3333........3333',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '............3333',
    '............3333',
    '............3333',
    '............3333',
  ]);
  save(21, {
    name: 'Funamboli',
    mood: 'alba',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) => city(heights, x, y, h)),
    bell: { x: 0, y: 5 }, // secret
    spawn: { x: 1, y: 1 },
    exit: { x: 14, y: 15, requires: 4 },
    fish: [{ x: 0, y: 3 }, { x: 15, y: 0 }, { x: 12, y: 16 }, { x: 7, y: 2, z: 3 }, { x: 13, y: 9, z: 3 }],
    checkpoints: [{ x: 12, y: 1 }],
    ropes: [
      { from: [3, 2], to: [12, 2], z: 3 },
      { from: [13, 5], to: [13, 13], z: 3 },
    ],
    hints: ['Cammina sulla corda: resta al centro!'],
  });
}

// ---------------- Level 22: Il gatto del vicolo (rival cats)
{
  const heights = parse([
    '222222222222..3333',
    '222222222222..3333',
    '222333222222..3333',
    '222333222222..3333',
    '222222222222..3333',
    '222222222333..3333',
    '222222222333......',
    '222222222222......',
    '222222222222......',
    '222222222222......',
    '222222222222......',
    '222222222222......',
  ]);
  save(22, {
    name: 'Il gatto del vicolo',
    mood: 'sera',
    par: 20,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h === 3 ? 'lastre' : city(heights, x, y, h))),
    bell: { x: 11, y: 11 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 16, y: 1, requires: 4 },
    fish: [{ x: 4, y: 2 }, { x: 10, y: 5 }, { x: 1, y: 11 }, { x: 8, y: 10 }, { x: 16, y: 4 }],
    checkpoints: [{ x: 11, y: 0 }],
    enemies: [
      { type: 'gatto', path: [[1, 8], [10, 8]], speed: 1.4 },
      { type: 'gatto', path: [[6, 1], [10, 1]], speed: 1.3 },
    ],
    hints: ['I gatti del vicolo scattano verso di te e poi si stancano: colpiscili allora'],
  });
}

// ---------------- Level 23: Tegole e corde
{
  const heights = parse([
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
    '2222............2222',
  ]);
  save(23, {
    name: 'Tegole e corde',
    mood: 'tramonto',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) => city(heights, x, y, h)),
    bell: { x: 0, y: 0 }, // secret
    spawn: { x: 1, y: 4 },
    exit: { x: 18, y: 4, requires: 4 },
    fish: [{ x: 1, y: 8 }, { x: 9, y: 2, z: 2 }, { x: 10, y: 6, z: 2 }, { x: 18, y: 1 }, { x: 17, y: 8 }],
    checkpoints: [{ x: 16, y: 0 }],
    ropes: [
      { from: [3, 2], to: [16, 2], z: 2 },
      { from: [3, 6], to: [16, 6], z: 2 },
    ],
    enemies: [{ type: 'gatto', path: [[16, 7], [19, 7]], speed: 1.3 }],
    hints: ['Due corde lunghe: la seconda ha un pesce a metà'],
  });
}

// ---------------- Level 24: La piazza del mercato (plates and a rival)
{
  const heights = parse([
    '............52222225',
    '............52222225',
    '............52222225',
    '............55525555',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
    '22222.......22222222',
  ]);
  save(24, {
    name: 'La piazza del mercato',
    par: 40,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 5 ? 'roccia' : y <= 2 ? 'lastre' : city(heights, x, y, h))),
    bell: { x: 14, y: 2 }, // secret
    spawn: { x: 1, y: 6 },
    exit: { x: 16, y: 1, requires: 5 },
    fish: [{ x: 0, y: 4 }, { x: 2, y: 10 }, { x: 18, y: 5 }, { x: 13, y: 11 }, { x: 13, y: 0 }, { x: 18, y: 2 }],
    plates: [
      { x: 3, y: 7, time: 6, bridge: cellsLine(5, 7, 11, 7), gate: [] },
      { x: 17, y: 9, time: 6, bridge: [], gate: [[15, 3]] },
    ],
    checkpoints: [{ x: 19, y: 4 }],
    enemies: [{ type: 'gatto', path: [[12, 8], [19, 8]], speed: 1.4 }],
    hints: ['Pedane, ponti e un gatto di guardia'],
  });
}

// ---------------- Level 25: Il campanile (smoke and a rope up the bell tower)
{
  const heights = parse([
    '............8888',
    '............8888',
    '............8888',
    '55555.......5555',
    '55555.......5555',
    '55555.......5555',
    '55555.......5555',
    '55555...........',
    '................',
    '2222222.........',
    '2222222.........',
    '2222222.........',
    '2222222.........',
    '2222222.........',
  ]);
  save(25, {
    name: 'Il campanile',
    mood: 'nuvole',
    par: 30,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 8 ? 'roccia' : city(heights, x, y, h))),
    bell: { x: 6, y: 13 }, // secret
    spawn: { x: 3, y: 12 },
    exit: { x: 13, y: 1, requires: 4 },
    fish: [{ x: 5, y: 12 }, { x: 0, y: 3 }, { x: 8, y: 5, z: 5 }, { x: 15, y: 6 }, { x: 15, y: 0 }],
    checkpoints: [{ x: 0, y: 6 }, { x: 15, y: 3 }],
    winds: [smoke(1, 9, 2, 2, 5), smoke(12, 3, 2, 2, 8)],
    ropes: [{ from: [4, 5], to: [12, 5], z: 5 }],
    hints: ['Fumo, corda, ancora fumo: fino in cima al campanile'],
  });
}

// ---------------- Level 26: Notte in città (rivals and smoke)
{
  const heights = parse([
    '............6666..',
    '............6666..',
    '............6666..',
    '33333333333333....',
    '33333333333333....',
    '33333433333333....',
    '33333333333333....',
    '33333333333333....',
    '33333333333333....',
    '33333333333333....',
    '33333333333333....',
    '33333333333333....',
  ]);
  save(26, {
    name: 'Notte in città',
    mood: 'sera',
    par: 25,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (h >= 4 ? 'lastre' : city(heights, x, y, h))),
    bell: { x: 0, y: 11 }, // secret
    spawn: { x: 1, y: 10 },
    exit: { x: 14, y: 1, requires: 4 },
    fish: [{ x: 2, y: 4 }, { x: 10, y: 10 }, { x: 6, y: 7 }, { x: 5, y: 5 }, { x: 15, y: 0 }],
    checkpoints: [{ x: 0, y: 3 }],
    winds: [smoke(12, 3, 2, 2, 6, 2.2, 1.2)],
    enemies: [
      { type: 'gatto', path: [[1, 6], [12, 6]], speed: 1.4 },
      { type: 'gatto', path: [[1, 9], [12, 9]], speed: 1.3 },
    ],
    hints: ['Di notte i gatti del vicolo sono in giro'],
  });
}

// ---------------- Level 27: Il tetto più alto (the crow over the rooftops)
{
  const heights = parse([
    '......3333......',
    '......3333......',
    '....22222222....',
    '...2222222222...',
    '..552222222255..',
    '..552222222255..',
    '..222222222222..',
    '..222222222222..',
    '..222222222222..',
    '..222222222222..',
    '...2222222222...',
    '....22222222....',
    '.......22.......',
    '.......22.......',
    '......2222......',
    '......2222......',
  ]);
  save(27, {
    name: 'Il tetto più alto',
    mood: 'sera',
    par: 65,
    heights,
    tiles: tilesBy(heights, (x, y, h) => (y <= 1 ? 'lastre' : h >= 5 ? 'lastre' : 'tegole')),
    bell: { x: 12, y: 4 }, // secret
    spawn: { x: 7, y: 14 },
    exit: { x: 7, y: 0, requires: 4 },
    boss: { x: 7, y: 7, radius: 3.5, kind: 'corvo' },
    fish: [{ x: 2, y: 4 }, { x: 13, y: 5 }, { x: 7, y: 9 }, { x: 5, y: 8 }, { x: 10, y: 8 }],
    checkpoints: [{ x: 7, y: 11 }],
    winds: [smoke(4, 4, 1, 2, 5), smoke(11, 4, 1, 2, 5)],
    hints: ['Il corvo è tornato, e qui le tegole scivolano'],
  });
}
console.log('levels written');
