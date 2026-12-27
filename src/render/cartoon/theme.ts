/**
 * Themes of the drawn styles. Cartoon, pastel and comic share every shape (cartoon/terrain.ts,
 * cartoon/props.ts, catArt.ts); a theme sets palette, outline and kind of shade. Data only.
 */
import type { Material } from '../../level/schema';
import type { BodyKind } from '../outdoorArt';
import { STYLE } from '../style';

export type Tones = [left: string, right: string];

export interface Theme {
  /** Colour of the drawn features (eyes, cracks) and of the outlines, when there are any. */
  ink: string;
  outlined: boolean;
  /** cel: one hard step; soft: blended light and shade; dots: printed halftone. */
  shade: 'cel' | 'soft' | 'dots';
  /** Thin inner lines (joints, planks) of strength 0..1. */
  line(a: number): string;
  /** Applied to every colour of the shared palette. */
  tone(rgb: number): number;
  /** Characters: outline colour, thickness (design units) and what to do with their colours. */
  sprite: { outline: number; width: number; tone(rgb: number): number };
  /** Tint of the level's mood (sunset, night…), multiplied over everything. */
  mood(rgb: number): number;
  water: { base: string; halo: string; foam: string; wave: string; waveWidth: number };
  buttons: { jump: number; dash: number; scratch: number; other: number; ring: number };
  /** Edge of the text and of the buttons. */
  textEdge: string;
  /** Font of titles, labels and HUD, shipped in public/fonts (default: the rounded system face). */
  font?: { family: string; url: string };
  /** Boxes behind the HUD counters, with the colours of the text on them. */
  panel?: { fill: number; text: string; good: string; goodSafe: string; bad: string };
  /** The cat speaks in balloons. */
  balloons?: boolean;
  props?: Partial<Record<'red' | 'redDark' | 'gold' | 'wood' | 'woodDark' | 'woodLight' | 'leaf' | 'leafDark' | 'fish' | 'cream' | 'stone' | 'stoneDark', string>>;
  body?: Record<BodyKind, Tones>;
  ground?: Record<Material, { top: Tones; drip?: Tones; side?: Tones }>;
}

const same = (c: string): Tones => [c, c];
/** rgb moved a fraction k of the way to `to`. */
const towards = (rgb: number, to: number, k: number): number => {
  const ch = (s: number) => Math.round(((rgb >> s) & 255) + (((to >> s) & 255) - ((rgb >> s) & 255)) * k) << s;
  return ch(16) | ch(8) | ch(0);
};
/** rgb with its distance from grey multiplied by k. */
const vivid = (rgb: number, k: number): number => {
  const ch = [16, 8, 0].map((s) => (rgb >> s) & 255);
  const grey = (ch[0]! + ch[1]! + ch[2]!) / 3;
  const [r, g, b] = ch.map((v) => Math.max(0, Math.min(255, Math.round(grey + (v - grey) * k))));
  return (r! << 16) | (g! << 8) | b!;
};

const THEMES: Record<'cartoon' | 'pastel' | 'comic', Theme> = {
  cartoon: {
    ink: '#2a1a3a',
    outlined: true,
    shade: 'cel',
    line: (a) => `rgba(42,26,58,${a})`,
    tone: (c) => c,
    sprite: { outline: 0x2a1a3a, width: 1.35, tone: (c) => c },
    mood: (c) => c,
    water: { base: '#25b4e8', halo: '#5fd0f5', foam: '#d8f7ff', wave: '#8be3ff', waveWidth: 2.4 },
    buttons: { jump: 0xff9a3c, dash: 0x4fa8ff, scratch: 0xff4d5e, other: 0x8d85b8, ring: 0x2a1a3a },
    textEdge: '#2a1a3a',
  },
  pastel: {
    ink: '#5b4a6b',
    outlined: false,
    shade: 'soft',
    line: (a) => `rgba(255,255,255,${Math.min(0.85, a * 1.9)})`,
    tone: (c) => towards(c, 0xfff3ee, 0.42),
    sprite: { outline: 0x94607c, width: 0.7, tone: (c) => towards(vivid(c, 1.45), 0xfff0e8, 0.24) },
    mood: (c) => towards(c, 0xffffff, 0.5),
    water: { base: '#97d6e3', halo: '#bfeaee', foam: '#f1fcf8', wave: 'rgba(255,255,255,.65)', waveWidth: 2.6 },
    buttons: { jump: 0xffab6e, dash: 0x7fb6f2, scratch: 0xff8399, other: 0xa99ccb, ring: 0xffffff },
    textEdge: '#6a5583',
  },
  comic: {
    ink: '#17130f',
    outlined: true,
    shade: 'dots',
    line: (a) => `rgba(23,19,15,${Math.min(0.9, a * 1.7)})`,
    tone: (c) => c,
    sprite: { outline: 0x17130f, width: 1.5, tone: (c) => c },
    mood: (c) => c,
    water: { base: '#2f7fc4', halo: '#79b9e6', foam: '#fff6df', wave: '#17130f', waveWidth: 1.5 },
    buttons: { jump: 0xffc928, dash: 0x3fa3d6, scratch: 0xe2382f, other: 0x8d8069, ring: 0x17130f },
    textEdge: '#17130f',
    font: { family: 'Bangers', url: './fonts/bangers.woff2' },
    panel: { fill: 0xfff6df, text: '#17130f', good: '#1f8a4c', goodSafe: '#1c62b8', bad: '#d0281f' },
    balloons: true,
    props: { red: '#e2382f', redDark: '#a8231f', gold: '#ffd84d', wood: '#f0a95c', woodDark: '#b8562c', woodLight: '#ffcf8a', leaf: '#3f9f6b', leafDark: '#2c7a52', fish: '#6ec3e8', cream: '#fff6df', stone: '#d9ccb0', stoneDark: '#8d8069' },
    body: { terra: ['#f0873c', '#c9502c'], roccia: ['#cdbfa0', '#8d8069'], arenaria: ['#f7c873', '#e09a4a'] },
    ground: {
      prato: { top: same('#ffd84d'), drip: ['#f5b81f', '#d9921a'] },
      fiorito: { top: same('#ffd84d'), drip: ['#f5b81f', '#d9921a'] },
      erbaalta: { top: same('#8fc46a'), drip: ['#5fa35a', '#3f7f4c'] },
      sentiero: { top: same('#fff6df') },
      ciottoli: { top: same('#fff6df') },
      ghiaia: { top: same('#d9ccb0') },
      sabbia: { top: same('#ffeab8') },
      roccia: { top: same('#f3e3c0') },
      muschio: { top: same('#a8cf7a'), drip: ['#7fb060', '#56864a'] },
      lastre: { top: same('#f3e3c0') },
      assi: { top: same('#f0a95c'), side: ['#d9823c', '#a34a26'] },
      ghiaccio: { top: same('#d9f1fb'), drip: ['#ffffff', '#c4e6f5'], side: ['#8cc4e8', '#4f8cc0'] },
      fango: { top: same('#a8623c'), drip: ['#8a4a2c', '#6b3620'] },
      tegole: { top: same('#e2382f'), side: ['#fff6df', '#e3cfa0'] },
      foglie: { top: same('#f58a3a'), drip: ['#e2382f', '#a8231f'] },
    },
  },
};

/** Theme of the current style (classic never uses it). */
export const THEME: Theme = THEMES[STYLE === 'classic' ? 'cartoon' : STYLE];

/** A `#rrggbb` colour of the shared palette in the current theme; anything else is returned as is. */
export function tone(col: string): string {
  if (col.length !== 7 || col[0] !== '#' || col === THEME.ink) return col;
  return `#${THEME.tone(parseInt(col.slice(1), 16)).toString(16).padStart(6, '0')}`;
}
