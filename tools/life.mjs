// The lively side of the levels: vases, powers (one kind per world) and the ten friends to invite to the
// moon party. Kept apart from the maps: the build scripts add it with withLife(n, level). Everything
// here is optional for finishing a level; `npm test` checks that it stands on free, reachable ground
// and that a friend can be reached again from what it has lost.
const vases = (...cells) => cells.map(([x, y]) => ({ x, y }));
const row = (y, x0, x1) => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y]);

const LIFE = {
  // World 1: catnip
  1: { friend: { x: 5, y: 10, id: 'miele', want: 'miao' } },
  2: { vases: vases([3, 5], [1, 5]), powers: [{ x: 2, y: 13, kind: 'erba' }] },
  4: { vases: [{ x: 3, y: 3, contains: 'oggetto' }], friend: { x: 5, y: 7, id: 'biscotto', want: 'oggetto', thing: 'topolino' } },
  6: { powers: [{ x: 4, y: 11, kind: 'erba' }] },
  8: { powers: [{ x: 4, y: 13, kind: 'erba' }] },
  // World 2: yarn ball
  10: { friend: { x: 4, y: 9, id: 'castagna', want: 'oggetto', thing: 'sciarpa', at: [0, 11] } },
  12: { vases: vases([2, 8]) },
  13: { powers: [{ x: 5, y: 9, kind: 'gomitolo', cells: row(9, 6, 9) }] },
  15: { vases: vases([13, 8]), powers: [{ x: 4, y: 5, kind: 'gomitolo', cells: row(5, 5, 11) }] },
  16: { powers: [{ x: 5, y: 9, kind: 'gomitolo', cells: row(9, 6, 9) }], friend: { x: 11, y: 9, id: 'goccia', want: 'nemici', n: 1 } },
  18: { vases: vases([3, 5]) },
  // World 3: feather
  19: { powers: [{ x: 2, y: 9, kind: 'piuma' }] },
  20: { powers: [{ x: 3, y: 5, kind: 'piuma' }] },
  22: { vases: vases([10, 6]), friend: { x: 4, y: 9, id: 'ombretta', want: 'nemici', n: 2 } },
  24: { vases: vases([1, 7]) },
  25: { powers: [{ x: 4, y: 10, kind: 'piuma' }] },
  26: { vases: [{ x: 13, y: 2, contains: 'oggetto' }], friend: { x: 11, y: 4, id: 'tegola', want: 'oggetto', thing: 'stella' } },
  27: { vases: vases([3, 5]) },
  // World 4: firefly
  29: { friend: { x: 1, y: 2, id: 'scatolo', want: 'oggetto', thing: 'cuscino', at: [13, 0] } },
  30: { powers: [{ x: 1, y: 4, kind: 'lucciola' }] },
  32: { powers: [{ x: 0, y: 12, kind: 'lucciola' }] },
  33: { friend: { x: 3, y: 11, id: 'lilla', want: 'miao' } },
  34: { powers: [{ x: 3, y: 9, kind: 'lucciola' }] },
  36: { vases: vases([3, 12]) },
  // World 5: shadow
  37: { friend: { x: 2, y: 2, id: 'cenere', want: 'oggetto', thing: 'lanterna', at: [15, 1] } },
  41: { powers: [{ x: 3, y: 8, kind: 'ombra' }], friend: { x: 7, y: 2, id: 'zefiro', want: 'nemici', n: 2 } },
  42: { powers: [{ x: 2, y: 2, kind: 'ombra' }] },
  44: { powers: [{ x: 12, y: 12, kind: 'ombra' }] },
  45: { vases: vases([3, 12]) },
};

export const withLife = (n, level) => ({ ...level, ...LIFE[n] });
