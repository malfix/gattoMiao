import type { CellKind } from './model';
import { ICONS } from './draw';

/** Editor tools (toolbar order). */
export type Tool =
  | 'height'
  | 'material'
  | 'spawn'
  | 'exit'
  | 'bell'
  | 'boss'
  | CellKind
  | 'enemy'
  | 'platform'
  | 'lever'
  | 'plate'
  | 'mcushion'
  | 'wind'
  | 'updraft'
  | 'rope'
  | 'light'
  | 'boxes'
  | 'gomitolo'
  | 'erase';

export const TOOLS: { id: Tool; icon: string; key?: string }[] = [
  { id: 'height', icon: '⛰️', key: 'h' },
  { id: 'material', icon: '🎨', key: 'm' },
  { id: 'spawn', icon: ICONS.spawn!, key: 's' },
  { id: 'exit', icon: ICONS.exit!, key: 'x' },
  { id: 'fish', icon: ICONS.fish!, key: 'f' },
  { id: 'bell', icon: '🔔', key: 'b' },
  { id: 'boss', icon: '🐦' },
  { id: 'crate', icon: ICONS.crate! },
  { id: 'crateFish', icon: '📦🐟' },
  { id: 'checkpoint', icon: ICONS.checkpoint!, key: 'c' },
  { id: 'spikes', icon: ICONS.spikes! },
  { id: 'mud', icon: ICONS.mud! },
  { id: 'cushion', icon: ICONS.cushion! },
  { id: 'crumble', icon: '🪵' },
  { id: 'enemy', icon: ICONS.granchio!, key: 'n' },
  { id: 'platform', icon: '🛶', key: 'p' },
  { id: 'lever', icon: ICONS.lever!, key: 'l' },
  { id: 'plate', icon: '⏺' },
  { id: 'mcushion', icon: '🍄↔' },
  { id: 'wind', icon: '🍃', key: 'w' },
  { id: 'updraft', icon: '⬆️' },
  { id: 'rope', icon: '🪢' },
  { id: 'light', icon: '🏮' },
  { id: 'boxes', icon: '📦↔' },
  { id: 'vase', icon: ICONS.vase!, key: 'v' },
  { id: 'erba', icon: ICONS.erba! },
  { id: 'gomitolo', icon: ICONS.gomitolo! },
  { id: 'piuma', icon: ICONS.piuma! },
  { id: 'lucciola', icon: ICONS.lucciola! },
  { id: 'ombra', icon: ICONS.ombra! },
  { id: 'erase', icon: '🧽', key: 'e' },
];
export const DIRS: { label: string; d: [number, number] }[] = [
  { label: '→ +x', d: [1, 0] },
  { label: '← −x', d: [-1, 0] },
  { label: '↓ +y', d: [0, 1] },
  { label: '↑ −y', d: [0, -1] },
];

export const CSS = `
  body { margin: 0; background: #1d1a24; color: #eee6d8; font: 13px/1.4 system-ui, sans-serif; }
  #game { display: block !important; }
  html, body, #game { user-select: auto !important; -webkit-user-select: auto !important; touch-action: auto !important; }
  #ed { display: grid; grid-template-columns: 250px 1fr 300px; height: 100vh; width: 100vw; }
  #ed aside { padding: 10px; overflow-y: auto; background: #26222f; }
  #ed h2 { margin: 12px 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #ffd27f; }
  #ed h1 { margin: 0 0 8px; font-size: 16px; color: #ffd27f; }
  #ed .tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
  #ed button { background: #3a3446; color: #eee6d8; border: 1px solid #4a4458; border-radius: 6px; padding: 5px 6px; cursor: pointer; font: inherit; }
  #ed button:hover { background: #4a4458; }
  #ed button.on { background: #ffd27f; color: #1d1a24; border-color: #ffd27f; }
  #ed .tools button { display: flex; flex-direction: column; align-items: center; font-size: 11px; }
  #ed .tools button span { font-size: 18px; }
  #ed label { display: block; margin: 6px 0 2px; color: #b8b0c4; }
  #ed input, #ed select, #ed textarea { box-sizing: border-box; width: 100%; background: #1d1a24; color: #eee6d8; border: 1px solid #4a4458; border-radius: 4px; padding: 4px; font: inherit; }
  #ed textarea { height: 80px; resize: vertical; }
  #ed .row { display: flex; gap: 4px; align-items: center; }
  #ed .row > * { flex: 1; }
  #ed .help { color: #9a92a8; font-size: 12px; margin-top: 6px; }
  #ed main { overflow: auto; display: flex; align-items: flex-start; justify-content: center; padding: 16px; }
  #ed canvas { cursor: crosshair; box-shadow: 0 2px 16px #0008; }
  #ed .bar { display: flex; flex-wrap: wrap; gap: 4px; }
  #ed .check div { margin: 3px 0; }
  #ed .bad { color: #ff8a7a; }
  #ed .good { color: #8fe38a; }
  #ed .play { background: #3f8a3a; border-color: #5aa850; font-weight: bold; }
  #ed .swatches { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
  #ed .swatches button { padding: 3px 2px; font-size: 10px; }
`;

