import type { EnemyType, Material } from '../level/schema';
import { depth, width, type Level } from './model';

export const MAT_COLOR: Record<Material, string> = {
  prato: '#6fae45',
  fiorito: '#8cc455',
  erbaalta: '#4d8a2c',
  sentiero: '#b89064',
  ciottoli: '#8f8a80',
  ghiaia: '#9b9385',
  sabbia: '#e2c98f',
  roccia: '#8a8c86',
  muschio: '#6b8a4a',
  lastre: '#a8a296',
  assi: '#9a6a40',
  ghiaccio: '#bfe4f2',
  fango: '#5a3e26',
  foglie: '#c8702a',
  tegole: '#b8503a',
};
export const ICONS: Record<string, string> = {
  spawn: '🐱',
  exit: '🏠',
  fish: '🐟',
  checkpoint: '🥣',
  crate: '📦',
  spikes: '🌵',
  mud: '🟤',
  cushion: '🍄',
  granchio: '🦀',
  riccio: '🦔',
  rana: '🐸',
  gatto: '🐈‍⬛',
  lever: '🕹️',
  vase: '🏺',
  erba: '🌿',
  gomitolo: '🧶',
  piuma: '🪶',
  lucciola: '✨',
  ombra: '👻',
};

/** What the editor grid shows besides the level. */
export interface EditorView {
  level: Level;
  /** Reachable surfaces ("x,y,h"), to dim the rest; null = no overlay. */
  reach: Set<string> | null;
  /** Selected lever or plate (its cells highlighted), -1 = none. */
  lever: number;
  leverKind: 'switches' | 'plates';
  /** Path being drawn (enemy or raft). */
  path: [number, number][];
  /** Wind area being dragged from here to the hover cell. */
  dragStart: [number, number] | null;
  hover: [number, number] | null;
}

/** Draws the top-down level grid; returns the cell size in px. `avail`: space for the grid, px. */
export function drawEditor(canvas: HTMLCanvasElement, g0: CanvasRenderingContext2D, avail: number, st: EditorView): number {
  const l = st.level;
  const W = width(l);
  const D = depth(l);
  const cell = Math.max(18, Math.min(44, Math.floor(avail / Math.max(W, D))));
  const C = cell;
  const dpr = window.devicePixelRatio || 1;
  if (canvas.width !== W * C * dpr || canvas.height !== D * C * dpr) {
    canvas.width = W * C * dpr;
    canvas.height = D * C * dpr;
    canvas.style.width = `${W * C}px`;
    canvas.style.height = `${D * C}px`;
  }
  const g = g0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const maxH = Math.max(1, ...l.heights.flat());
  for (let y = 0; y < D; y++)
    for (let x = 0; x < W; x++) {
      const h = l.heights[y]![x]!;
      if (h === 0) {
        g.fillStyle = (x + y) % 2 ? '#2a6f8a' : '#2d7591';
        g.fillRect(x * C, y * C, C, C);
        continue;
      }
      const m = l.tiles[y]![x] ?? (h <= 1 ? 'prato' : 'roccia');
      g.fillStyle = MAT_COLOR[m];
      g.fillRect(x * C, y * C, C, C);
      // Higher = lighter.
      g.fillStyle = `rgba(255,255,255,${(0.35 * (h - 1)) / maxH})`;
      g.fillRect(x * C, y * C, C, C);
      g.fillStyle = m === 'fango' ? '#f0e0c8' : '#1d1a24';
      g.font = `bold ${Math.round(C * 0.28)}px system-ui`;
      g.fillText(String(h), x * C + C * 0.18, y * C + C * 0.2);
      if (st.reach && ![...st.reach].some((k) => k.startsWith(`${x},${y},`))) {
        g.fillStyle = 'rgba(20,10,30,.45)';
        g.fillRect(x * C, y * C, C, C);
      }
    }
  // Grid.
  g.strokeStyle = 'rgba(0,0,0,.25)';
  g.lineWidth = 1;
  for (let x = 0; x <= W; x++) g.strokeRect(x * C, 0, 0, D * C);
  for (let y = 0; y <= D; y++) g.strokeRect(0, y * C, W * C, 0);

  const icon = (s: string, x: number, y: number, scale = 0.55, dx = 0, dy = 0) => {
    g.font = `${Math.round(C * scale)}px system-ui`;
    g.fillText(s, x * C + C / 2 + dx * C, y * C + C / 2 + dy * C);
  };
  const tag = (s: string, x: number, y: number) => {
    g.font = `bold ${Math.round(C * 0.24)}px system-ui`;
    g.fillStyle = '#fff';
    g.fillText(s, x * C + C * 0.8, y * C + C * 0.82);
  };

  // Winds.
  for (const w of l.winds) {
    g.fillStyle = 'rgba(200,255,200,.18)';
    g.fillRect(w.x * C, w.y * C, w.w * C, w.d * C);
    g.strokeStyle = 'rgba(200,255,200,.7)';
    g.setLineDash([4, 3]);
    g.strokeRect(w.x * C + 1, w.y * C + 1, w.w * C - 2, w.d * C - 2);
    g.setLineDash([]);
    g.fillStyle = 'rgba(230,255,230,.9)';
    const a = Math.atan2(w.dy, w.dx);
    for (let y = w.y; y < w.y + w.d; y++)
      for (let x = w.x; x < w.x + w.w; x++) {
        g.save();
        g.translate(x * C + C / 2, y * C + C / 2);
        g.rotate(a);
        g.font = `${Math.round(C * 0.4)}px system-ui`;
        g.fillText('➜', 0, 0);
        g.restore();
      }
  }
  // Crumbles.
  for (const c of l.crumbles) {
    g.fillStyle = 'rgba(190,140,90,.9)';
    g.fillRect(c.x * C + 3, c.y * C + 3, C - 6, C - 6);
    g.strokeStyle = '#3a2414';
    for (let k = 1; k < 4; k++) g.strokeRect(c.x * C + 3, c.y * C + 3 + (k * (C - 6)) / 4, C - 6, 0);
    if (c.z !== undefined) tag(`z${c.z}`, c.x, c.y);
  }
  // Levers and their cells.
  l.switches.forEach((s, i) => {
    const sel = st.leverKind === 'switches' && i === st.lever;
    for (const [x, y] of s.bridge) {
      g.fillStyle = sel ? 'rgba(160,110,60,.95)' : 'rgba(160,110,60,.55)';
      g.fillRect(x * C + 2, y * C + C * 0.3, C - 4, C * 0.4);
    }
    for (const [x, y] of s.gate) {
      g.fillStyle = sel ? '#6a4020' : 'rgba(106,64,32,.7)';
      for (let k = 0; k < 4; k++) g.fillRect(x * C + 4 + (k * (C - 8)) / 4, y * C + 3, (C - 8) / 5, C - 6);
    }
    g.strokeStyle = sel ? '#ffd27f' : 'rgba(255,210,127,.4)';
    g.setLineDash([3, 3]);
    for (const [x, y] of [...s.bridge, ...s.gate]) {
      g.beginPath();
      g.moveTo(s.x * C + C / 2, s.y * C + C / 2);
      g.lineTo(x * C + C / 2, y * C + C / 2);
      g.stroke();
    }
    g.setLineDash([]);
    icon(ICONS.lever!, s.x, s.y);
    if (sel) {
      g.strokeStyle = '#ffd27f';
      g.lineWidth = 2;
      g.strokeRect(s.x * C + 1, s.y * C + 1, C - 2, C - 2);
      g.lineWidth = 1;
    }
  });
  // Point entities.
  for (const h of l.hazards) icon(h.type === 'spikes' ? ICONS.spikes! : ICONS.mud!, h.x, h.y);
  for (const c of l.cushions) icon(ICONS.cushion!, c.x, c.y);
  for (const v of l.vases ?? []) icon(ICONS.vase!, v.x, v.y);
  for (const p of l.powers ?? []) {
    for (const [x, y] of p.cells ?? []) {
      g.fillStyle = 'rgba(240,98,138,.45)';
      g.fillRect(x * C + 3, y * C + 3, C - 6, C - 6);
    }
    icon(ICONS[p.kind]!, p.x, p.y);
  }
  if (l.friend) {
    icon('😺', l.friend.x, l.friend.y);
    if (l.friend.at) icon('🎁', l.friend.at[0], l.friend.at[1]);
  }
  for (const c of l.checkpoints) icon(ICONS.checkpoint!, c.x, c.y);
  for (const b of l.breakables) {
    icon(ICONS.crate!, b.x, b.y);
    if (b.contains === 'fish') icon(ICONS.fish!, b.x, b.y, 0.32, 0.25, 0.25);
  }
  for (const f of l.fish) {
    icon(ICONS.fish!, f.x, f.y);
    if (f.z !== undefined) tag(`z${f.z}`, f.x, f.y);
  }
  // Paths.
  const drawPath = (path: readonly (readonly [number, number])[], color: string, off = 0.5) => {
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    path.forEach(([x, y], i) => (i ? g.lineTo((x + off) * C, (y + off) * C) : g.moveTo((x + off) * C, (y + off) * C)));
    g.stroke();
    g.lineWidth = 1;
    for (const [x, y] of path) {
      g.fillStyle = color;
      g.beginPath();
      g.arc((x + off) * C, (y + off) * C, 3, 0, Math.PI * 2);
      g.fill();
    }
  };
  for (const p of l.platforms) {
    g.fillStyle = 'rgba(140,96,56,.6)';
    g.fillRect(p.path[0]![0] * C, p.path[0]![1] * C, p.w * C, p.d * C);
    drawPath(p.path, '#d8a060', 0.5);
    tag(`z${p.z}`, p.path[0]![0], p.path[0]![1]);
  }
  const ENEMY_COLOR: Record<EnemyType, string> = { granchio: '#ff7050', riccio: '#c8a070', rana: '#80d050', gatto: '#9a90b0' };
  for (const e of l.enemies) {
    drawPath(e.path, ENEMY_COLOR[e.type]);
    icon(ICONS[e.type]!, e.path[0]![0], e.path[0]![1]);
  }
  if (l.boss) {
    const r = l.boss.radius ?? 3;
    g.strokeStyle = 'rgba(255,90,74,.8)';
    g.setLineDash([5, 4]);
    g.beginPath();
    g.arc((l.boss.x + 0.5) * C, (l.boss.y + 0.5) * C, r * C, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    icon('🐦', l.boss.x, l.boss.y);
  }
  if (l.bell) {
    icon('🔔', l.bell.x, l.bell.y);
    if (l.bell.z !== undefined) tag(`z${l.bell.z}`, l.bell.x, l.bell.y);
  }
  // World 2 mechanics (shown, not editable here yet).
  for (const m of l.movingCushions ?? []) {
    drawPath(m.path, '#ff9a6a');
    icon(ICONS.cushion!, m.path[0]![0], m.path[0]![1]);
  }
  (l.plates ?? []).forEach((p, i) => {
    const sel = st.leverKind === 'plates' && i === st.lever;
    for (const [x, y] of p.bridge) {
      g.fillStyle = sel ? 'rgba(160,110,60,.95)' : 'rgba(160,110,60,.45)';
      g.fillRect(x * C + 2, y * C + C * 0.3, C - 4, C * 0.4);
    }
    for (const [x, y] of p.gate) {
      g.fillStyle = sel ? '#6a4020' : 'rgba(106,64,32,.6)';
      for (let k = 0; k < 4; k++) g.fillRect(x * C + 4 + (k * (C - 8)) / 4, y * C + 3, (C - 8) / 5, C - 6);
    }
    if (sel) {
      g.strokeStyle = '#ffd27f';
      g.lineWidth = 2;
      g.strokeRect(p.x * C + 1, p.y * C + 1, C - 2, C - 2);
      g.lineWidth = 1;
    }
    icon('⏺', p.x, p.y);
    tag(`${p.time}s`, p.x, p.y);
  });
  for (const w of l.winds) if (w.up !== undefined) tag(`↑${w.up}`, w.x, w.y);
  for (const r of l.ropes ?? []) {
    g.strokeStyle = '#e8d0a0';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo((r.from[0] + 0.5) * C, (r.from[1] + 0.5) * C);
    g.lineTo((r.to[0] + 0.5) * C, (r.to[1] + 0.5) * C);
    g.stroke();
    g.lineWidth = 1;
    tag(`z${r.z}`, r.from[0], r.from[1]);
  }
  for (const b of l.lightBridges ?? []) {
    g.fillStyle = b.shadow ? 'rgba(110, 90, 170, 0.5)' : 'rgba(255, 220, 120, 0.45)';
    for (const [x, y] of b.cells) g.fillRect(x * C + 3, y * C + 3, C - 6, C - 6);
    const [mx, my] = b.cells[Math.floor(b.cells.length / 2)]!;
    tag(`${b.shadow ? '🌑' : '🏮'}${['0', '⟳', '⟳⟳', '⟲'][b.view]} z${b.z}`, mx, my);
  }
  (l.boxes ?? []).forEach((b, i) => {
    const color = ['#d8483a', '#3a86d8', '#5aae3a', '#e0a828'][i % 4]!;
    g.strokeStyle = color;
    g.setLineDash([4, 4]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo((b.a[0] + 0.5) * C, (b.a[1] + 0.5) * C);
    g.lineTo((b.b[0] + 0.5) * C, (b.b[1] + 0.5) * C);
    g.stroke();
    g.setLineDash([]);
    g.lineWidth = 1;
    icon('📦', b.a[0], b.a[1]);
    icon('📦', b.b[0], b.b[1]);
  });
  if (l.tide) {
    g.fillStyle = '#9fd8ff';
    g.font = `bold ${Math.round(C * 0.4)}px system-ui`;
    g.textAlign = 'left';
    g.fillText(`🌊 ${l.tide.dry}s / ${l.tide.wet}s`, 6, C * 0.5);
    g.textAlign = 'center';
  }
  icon(ICONS.spawn!, l.spawn.x, l.spawn.y, 0.65);
  icon(ICONS.exit!, l.exit.x, l.exit.y, 0.65);

  // Path being drawn, wind being dragged, hover.
  if (st.path.length) drawPath(st.hover ? [...st.path, st.hover] : st.path, '#ffd27f');
  if (st.dragStart && st.hover) {
    const x = Math.min(st.dragStart[0], st.hover[0]);
    const y = Math.min(st.dragStart[1], st.hover[1]);
    g.strokeStyle = '#c8ffc8';
    g.lineWidth = 2;
    g.strokeRect(x * C, y * C, (Math.abs(st.dragStart[0] - st.hover[0]) + 1) * C, (Math.abs(st.dragStart[1] - st.hover[1]) + 1) * C);
    g.lineWidth = 1;
  }
  if (st.hover) {
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.strokeRect(st.hover[0] * C + 1, st.hover[1] * C + 1, C - 2, C - 2);
    g.lineWidth = 1;
    g.fillStyle = '#fff';
    g.font = `${Math.round(Math.max(11, C * 0.26))}px system-ui`;
    g.textAlign = 'left';
    g.fillText(`${st.hover[0]},${st.hover[1]}`, 4, D * C - 8);
    g.textAlign = 'center';
  }
    return cell;
}
