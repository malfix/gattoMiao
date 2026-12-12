import { LEVELS } from '../config';
import { getLang } from '../core/i18n';
import { encodeLevel } from '../core/levelCode';
import { shareLink } from '../systems/galleryStore';
import { pulledLevers, reachableFrom, reaches, routeEstimate, suggestedPar } from '../level/graph';
import { LevelError, parseLevel, type Level as ParsedLevel } from '../level/loader';
import { ENEMY_TYPES, MATERIALS, MOODS, type EnemyType, type LevelData, type Material, type Mood } from '../level/schema';
import {
  addEnemy,
  addLever,
  addPlatform,
  addWind,
  depth,
  EDITOR_KEY,
  eraseAt,
  fishCount,
  leverAt,
  newLevel,
  normalize,
  PLAYTEST_KEY,
  resize,
  setExit,
  setHeight,
  setMaterial,
  setSpawn,
  toggle,
  toggleBell,
  toggleBoss,
  toggleLeverCell,
  toJSON,
  width,
  type CellKind,
  type Level,
} from './model';

type Tool =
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
  | 'wind'
  | 'erase';

const IT = {
  title: 'Editor livelli',
  tools: 'Strumenti',
  height: 'Altezza',
  material: 'Materiale',
  spawn: 'Partenza',
  exit: 'Cuccia',
  bell: 'Campanellino',
  boss: 'Gabbiano (boss)',
  fish: 'Pesce',
  checkpoint: 'Checkpoint',
  crate: 'Cassetta',
  crateFish: 'Cassetta + pesce',
  spikes: 'Rovi',
  mud: 'Pozza di fango',
  cushion: 'Fungo',
  crumble: 'Assi vecchie',
  enemy: 'Nemico',
  platform: 'Zattera',
  lever: 'Leva',
  wind: 'Vento',
  erase: 'Gomma',
  level: 'Livello',
  name: 'Nome',
  size: 'Dimensioni',
  requires: 'Pesci per la cuccia',
  par: 'Tempo obiettivo (s)',
  mood: 'Atmosfera',
  hints: 'Suggerimenti (uno per riga)',
  options: 'Opzioni strumento',
  value: 'Valore',
  zVoid: 'Quota sull’acqua',
  speed: 'Velocità',
  type: 'Tipo',
  pathHelp: 'Clic: aggiungi tappa · Invio o clic destro: fine · Esc: annulla',
  leverHelp: 'Clic su terra: nuova leva / scegli leva. Poi clic su acqua = ponte, su terra = palizzata. Clic destro sulla leva: elimina.',
  windHelp: 'Trascina per disegnare l’area. Clic destro: elimina.',
  paintHelp: 'Clic/trascina: dipingi · clic destro: ',
  heightRight: 'acqua (0)',
  materialRight: 'predefinito',
  toggleHelp: 'Clic: metti/togli',
  dir: 'Direzione',
  strength: 'Forza',
  on: 'Raffica (s)',
  off: 'Pausa (s)',
  bridgeZ: 'Quota ponte',
  check: 'Verifica',
  ok: 'Livello valido',
  exitReach: 'Cuccia raggiungibile',
  fishReach: 'Pesci raggiungibili',
  softlock: 'Nessun blocco dai checkpoint',
  bellReach: 'Campanellino raggiungibile',
  estimate: 'Percorso stimato {s} s → tempo obiettivo suggerito {par} s',
  usePar: 'Usa',
  new: 'Nuovo',
  open: 'Apri…',
  import: 'Importa file',
  export: 'Scarica JSON',
  copy: 'Copia JSON',
  share: '🔗 Condividi link',
  shared: 'Link copiato: mandalo a chi vuoi, si apre direttamente nel gioco.',
  shareInvalid: 'Correggi gli errori prima di condividere.',
  copied: 'Copiato!',
  play: '▶ Prova',
  undo: 'Annulla',
  redo: 'Ripeti',
  game: 'Torna al gioco',
  overlay: 'Mostra celle raggiungibili',
  confirmNew: 'Iniziare un livello nuovo? Le modifiche non scaricate andranno perse.',
  legend: 'Numero = altezza (0 = acqua). In gioco +x va in basso a destra, +y in basso a sinistra.',
};
const EN: typeof IT = {
  title: 'Level editor',
  tools: 'Tools',
  height: 'Height',
  material: 'Material',
  spawn: 'Start',
  exit: 'Cat bed',
  bell: 'Bell',
  boss: 'Seagull (boss)',
  fish: 'Fish',
  checkpoint: 'Checkpoint',
  crate: 'Crate',
  crateFish: 'Crate + fish',
  spikes: 'Brambles',
  mud: 'Mud puddle',
  cushion: 'Mushroom',
  crumble: 'Old planks',
  enemy: 'Enemy',
  platform: 'Raft',
  lever: 'Lever',
  wind: 'Wind',
  erase: 'Eraser',
  level: 'Level',
  name: 'Name',
  size: 'Size',
  requires: 'Fish to open the bed',
  par: 'Target time (s)',
  mood: 'Mood',
  hints: 'Hints (one per line)',
  options: 'Tool options',
  value: 'Value',
  zVoid: 'Height over water',
  speed: 'Speed',
  type: 'Type',
  pathHelp: 'Click: add waypoint · Enter or right click: finish · Esc: cancel',
  leverHelp: 'Click land: new lever / pick a lever. Then click water = bridge, land = palisade. Right click the lever: delete.',
  windHelp: 'Drag to draw the area. Right click: delete.',
  paintHelp: 'Click/drag: paint · right click: ',
  heightRight: 'water (0)',
  materialRight: 'default',
  toggleHelp: 'Click: add/remove',
  dir: 'Direction',
  strength: 'Strength',
  on: 'Gust (s)',
  off: 'Lull (s)',
  bridgeZ: 'Bridge height',
  check: 'Check',
  ok: 'Valid level',
  exitReach: 'Cat bed reachable',
  fishReach: 'Fish reachable',
  softlock: 'No soft-lock from checkpoints',
  bellReach: 'Bell reachable',
  estimate: 'Estimated route {s} s → suggested target time {par} s',
  usePar: 'Use',
  new: 'New',
  open: 'Open…',
  import: 'Import file',
  export: 'Download JSON',
  copy: 'Copy JSON',
  share: '🔗 Share link',
  shared: 'Link copied: send it to anyone, it opens straight in the game.',
  shareInvalid: 'Fix the errors before sharing.',
  copied: 'Copied!',
  play: '▶ Play',
  undo: 'Undo',
  redo: 'Redo',
  game: 'Back to the game',
  overlay: 'Show reachable cells',
  confirmNew: 'Start a new level? Changes you have not downloaded will be lost.',
  legend: 'Number = height (0 = water). In game +x goes down-right, +y down-left.',
};
const T = () => (getLang() === 'en' ? EN : IT);

const MAT_COLOR: Record<Material, string> = {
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
};
const ICONS: Record<string, string> = {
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
  lever: '🕹️',
};
const TOOLS: { id: Tool; icon: string; key?: string }[] = [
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
  { id: 'wind', icon: '🍃', key: 'w' },
  { id: 'erase', icon: '🧽', key: 'e' },
];
const DIRS: { label: string; d: [number, number] }[] = [
  { label: '→ +x', d: [1, 0] },
  { label: '← −x', d: [-1, 0] },
  { label: '↓ +y', d: [0, 1] },
  { label: '↑ −y', d: [0, -1] },
];

const CSS = `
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

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
}

/**
 * In-browser level editor (open with ?editor). A top-down grid of the level: paint heights and
 * materials, place entities, draw paths, levers and wind areas. The right panel validates the level
 * live (loader + reachability rules) and suggests a par time. "Play" hands the level to the game
 * through localStorage (?play=custom); the level being edited is saved there too.
 */
export class EditorApp {
  private level: Level;
  private tool: Tool = 'height';
  private heightValue = 1;
  private material: Material | null = 'prato';
  private zVoid = 1;
  private enemyType: EnemyType = 'granchio';
  private speed = 1.5;
  private plat = { w: 1, d: 1, z: 1 };
  private windDir: [number, number] = [1, 0];
  private wind = { strength: 3, on: 1.6, off: 1.6 };
  private path: [number, number][] = [];
  private lever = -1;
  private dragStart: [number, number] | null = null;
  private hover: [number, number] | null = null;
  private painting = false;
  private overlay = true;
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private parsed: ParsedLevel | null = null;
  private reach: Set<string> | null = null;

  private canvas = el('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private left = el('aside');
  private right = el('aside');
  private cell = 36;

  constructor(root: HTMLElement) {
    const saved = localStorage.getItem(EDITOR_KEY);
    let level: Level | null = null;
    if (saved)
      try {
        level = normalize(JSON.parse(saved) as LevelData);
      } catch {
        level = null;
      }
    this.level = level ?? newLevel();
    document.head.append(el('style', { textContent: CSS }));
    document.title = `gattoMiao — ${T().title}`;
    const main = el('main', {}, this.canvas);
    root.replaceChildren(el('div', { id: 'ed' }, this.left, main, this.right));
    this.bindCanvas();
    window.addEventListener('keydown', (e) => this.onKey(e));
    this.refresh();
  }

  // ---------------------------------------------------------------- state
  private snapshot(): void {
    this.undoStack.push(JSON.stringify(this.level));
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack = [];
  }
  private undo(): void {
    const s = this.undoStack.pop();
    if (!s) return;
    this.redoStack.push(JSON.stringify(this.level));
    this.level = JSON.parse(s) as Level;
    this.refresh();
  }
  private redo(): void {
    const s = this.redoStack.pop();
    if (!s) return;
    this.undoStack.push(JSON.stringify(this.level));
    this.level = JSON.parse(s) as Level;
    this.refresh();
  }
  private edit(fn: () => void, snapshot = true): void {
    if (snapshot) this.snapshot();
    fn();
    this.refresh();
  }

  /** Re-validates, saves, re-renders everything. */
  private refresh(): void {
    localStorage.setItem(EDITOR_KEY, JSON.stringify(toJSON(this.level)));
    this.validate();
    this.renderLeft();
    this.renderRight();
    this.draw();
  }

  private problems: string[] = [];
  private validate(): void {
    this.problems = [];
    this.parsed = null;
    this.reach = null;
    try {
      this.parsed = parseLevel({ ...toJSON(this.level), par: this.level.par ?? 1 });
    } catch (e) {
      this.problems = e instanceof LevelError ? e.problems : [String(e)];
      return;
    }
    this.reach = reachableFrom(this.parsed, this.parsed.spawn.x, this.parsed.spawn.y);
  }

  // ---------------------------------------------------------------- panels
  private renderLeft(): void {
    const t = T();
    const l = this.level;
    const tools = el('div', { className: 'tools' });
    for (const tl of TOOLS) {
      const b = el('button', { className: this.tool === tl.id ? 'on' : '', title: tl.key ? `${t[tl.id]} (${tl.key.toUpperCase()})` : t[tl.id] }, el('span', { textContent: tl.icon }), t[tl.id]);
      b.onclick = () => this.setTool(tl.id);
      tools.append(b);
    }
    const opts = el('div');
    this.toolOptions(opts);

    const name = el('input', { value: l.name });
    name.onchange = () => this.edit(() => (l.name = name.value || '?'));
    const w = el('input', { type: 'number', value: String(width(l)), min: '2', max: '48' });
    const d = el('input', { type: 'number', value: String(depth(l)), min: '2', max: '48' });
    const doResize = () => this.edit(() => resize(l, Number(w.value), Number(d.value)));
    w.onchange = doResize;
    d.onchange = doResize;
    const req = el('input', { type: 'number', value: String(l.exit.requires), min: '0', max: String(fishCount(l)) });
    req.onchange = () => this.edit(() => (l.exit.requires = Math.max(0, Math.round(Number(req.value)))));
    const par = el('input', { type: 'number', value: String(l.par ?? ''), min: '1' });
    par.onchange = () => this.edit(() => (l.par = Number(par.value) > 0 ? Number(par.value) : undefined));
    const mood = el('select');
    for (const m of ['', ...MOODS]) mood.append(el('option', { value: m, textContent: m || '—', selected: (l.mood ?? '') === m }));
    mood.onchange = () => this.edit(() => (mood.value ? (l.mood = mood.value as Mood) : delete l.mood));
    const hints = el('textarea', { value: l.hints.join('\n') });
    hints.onchange = () => this.edit(() => (l.hints = hints.value.split('\n').map((s) => s.trim()).filter(Boolean)));

    this.left.replaceChildren(
      el('h1', { textContent: `🐱 ${t.title}` }),
      el('h2', { textContent: t.tools }),
      tools,
      el('h2', { textContent: t.options }),
      opts,
      el('h2', { textContent: t.level }),
      el('label', { textContent: t.name }),
      name,
      el('label', { textContent: t.size }),
      el('div', { className: 'row' }, w, '×', d),
      el('label', { textContent: `${t.requires} (max ${fishCount(l)})` }),
      req,
      el('label', { textContent: t.par }),
      par,
      el('label', { textContent: t.mood }),
      mood,
      el('label', { textContent: t.hints }),
      hints,
      el('div', { className: 'help', textContent: t.legend }),
    );
  }

  private numberInput(label: string, value: number, step: number, set: (v: number) => void): HTMLElement[] {
    const i = el('input', { type: 'number', value: String(value), step: String(step) });
    i.onchange = () => {
      set(Number(i.value));
      this.draw();
    };
    return [el('label', { textContent: label }), i];
  }

  private toolOptions(box: HTMLElement): void {
    const t = T();
    const help = (s: string) => el('div', { className: 'help', textContent: s });
    switch (this.tool) {
      case 'height': {
        const row = el('div', { className: 'swatches' });
        for (let h = 0; h <= 9; h++) {
          const b = el('button', { className: this.heightValue === h ? 'on' : '', textContent: String(h) });
          b.onclick = () => {
            this.heightValue = h;
            this.renderLeft();
          };
          row.append(b);
        }
        box.append(el('label', { textContent: t.value }), row, help(t.paintHelp + t.heightRight + ' · 0-9'));
        return;
      }
      case 'material': {
        const row = el('div', { className: 'swatches' });
        for (const m of [null, ...MATERIALS]) {
          const b = el('button', { className: this.material === m ? 'on' : '', textContent: m ?? '—' });
          if (m) b.style.borderLeft = `6px solid ${MAT_COLOR[m]}`;
          b.onclick = () => {
            this.material = m;
            this.renderLeft();
          };
          row.append(b);
        }
        box.append(row, help(t.paintHelp + t.materialRight));
        return;
      }
      case 'fish':
      case 'bell':
      case 'crumble':
        box.append(...this.numberInput(t.zVoid, this.zVoid, 1, (v) => (this.zVoid = Math.max(0, v))), help(t.toggleHelp));
        return;
      case 'enemy': {
        const sel = el('select');
        for (const ty of ENEMY_TYPES) sel.append(el('option', { value: ty, textContent: `${ICONS[ty]} ${ty}`, selected: ty === this.enemyType }));
        sel.onchange = () => (this.enemyType = sel.value as EnemyType);
        box.append(el('label', { textContent: t.type }), sel, ...this.numberInput(t.speed, this.speed, 0.1, (v) => (this.speed = Math.max(0.1, v))), help(t.pathHelp));
        return;
      }
      case 'platform':
        box.append(
          el(
            'div',
            { className: 'row' },
            ...this.numberInput('w', this.plat.w, 1, (v) => (this.plat.w = Math.max(1, v))),
            ...this.numberInput('d', this.plat.d, 1, (v) => (this.plat.d = Math.max(1, v))),
          ),
          ...this.numberInput('z', this.plat.z, 1, (v) => (this.plat.z = Math.max(1, v))),
          ...this.numberInput(t.speed, this.speed, 0.1, (v) => (this.speed = Math.max(0.1, v))),
          help(t.pathHelp),
        );
        return;
      case 'lever': {
        const s = this.level.switches[this.lever];
        if (s) {
          const z = el('input', { type: 'number', value: String(s.z ?? this.level.heights[s.y]![s.x]), step: '1' });
          z.onchange = () => this.edit(() => (s.z = Math.max(0, Number(z.value))));
          box.append(el('label', { textContent: t.bridgeZ }), z);
        }
        box.append(help(t.leverHelp));
        return;
      }
      case 'wind': {
        const row = el('div', { className: 'swatches' });
        for (const d of DIRS) {
          const b = el('button', { className: this.windDir[0] === d.d[0] && this.windDir[1] === d.d[1] ? 'on' : '', textContent: d.label });
          b.onclick = () => {
            this.windDir = d.d;
            this.renderLeft();
          };
          row.append(b);
        }
        box.append(
          el('label', { textContent: t.dir }),
          row,
          ...this.numberInput(t.strength, this.wind.strength, 0.1, (v) => (this.wind.strength = Math.max(0.1, v))),
          el('div', { className: 'row' }, ...this.numberInput(t.on, this.wind.on, 0.1, (v) => (this.wind.on = Math.max(0.1, v))), ...this.numberInput(t.off, this.wind.off, 0.1, (v) => (this.wind.off = Math.max(0, v)))),
          help(t.windHelp),
        );
        return;
      }
      default:
        box.append(help(t.toggleHelp));
    }
  }

  private renderRight(): void {
    const t = T();
    const bar = el('div', { className: 'bar' });
    const button = (label: string, fn: () => void, cls = '') => {
      const b = el('button', { textContent: label, className: cls });
      b.onclick = fn;
      bar.append(b);
      return b;
    };
    button(t.play, () => this.play(), 'play');
    button(t.undo, () => this.undo());
    button(t.redo, () => this.redo());
    button(t.new, () => {
      if (confirm(t.confirmNew)) this.edit(() => (this.level = newLevel()));
    });
    const open = el('select');
    open.append(el('option', { textContent: t.open, value: '' }));
    for (const k of LEVELS) open.append(el('option', { textContent: k, value: k }));
    open.onchange = () => {
      if (open.value) void this.openLevel(open.value);
    };
    bar.append(open);
    button(t.import, () => this.importFile());
    button(t.export, () => this.download());
    const copy = button(t.copy, () => {
      void navigator.clipboard?.writeText(this.json()).then(() => (copy.textContent = t.copied));
    });
    button(t.share, () => void this.share());
    button(t.game, () => (window.location.href = window.location.pathname));

    const overlay = el('input', { type: 'checkbox', checked: this.overlay });
    overlay.style.width = 'auto';
    overlay.onchange = () => {
      this.overlay = overlay.checked;
      this.draw();
    };

    this.right.replaceChildren(bar, this.shareBox, el('label', {}, overlay, ' ', t.overlay), el('h2', { textContent: t.check }), this.checks());
  }

  private checks(): HTMLElement {
    const t = T();
    const box = el('div', { className: 'check' });
    const line = (ok: boolean, text: string) => box.append(el('div', { className: ok ? 'good' : 'bad', textContent: `${ok ? '✔' : '✘'} ${text}` }));
    if (this.problems.length) {
      for (const p of this.problems) line(false, p);
      return box;
    }
    const lv = this.parsed!;
    const r = this.reach!;
    line(true, t.ok);
    line(reaches(r, lv.exit.x, lv.exit.y), t.exitReach);
    const fishCells = [...lv.fish.map((f) => [f.x, f.y] as const), ...lv.breakables.filter((b) => b.contains === 'fish').map((b) => [b.x, b.y] as const)];
    const got = fishCells.filter(([x, y]) => reaches(r, x, y)).length;
    line(got === fishCells.length && got >= lv.exit.requires, `${t.fishReach}: ${got} / ${fishCells.length}`);
    const pulled = pulledLevers(lv, lv.spawn.x, lv.spawn.y);
    const stuck = lv.checkpoints.filter((cp) => {
      const rc = reachableFrom(lv, cp.x, cp.y, pulled);
      return !reaches(rc, lv.exit.x, lv.exit.y) || fishCells.some(([x, y]) => reaches(r, x, y) && !reaches(rc, x, y));
    });
    if (lv.bell) line(reaches(r, lv.bell.x, lv.bell.y), t.bellReach);
    line(stuck.length === 0, t.softlock + (stuck.length ? `: ${stuck.map((c) => `(${c.x},${c.y})`).join(' ')}` : ''));
    const est = routeEstimate(lv);
    if (Number.isFinite(est)) {
      const par = suggestedPar(est);
      const row = el('div', { textContent: t.estimate.replace('{s}', est.toFixed(1)).replace('{par}', String(par)) + ' ' });
      const use = el('button', { textContent: t.usePar });
      use.onclick = () => this.edit(() => (this.level.par = par));
      row.append(use);
      box.append(row);
    }
    return box;
  }

  private setTool(tool: Tool): void {
    this.tool = tool;
    this.path = [];
    this.dragStart = null;
    if (tool !== 'lever') this.lever = -1;
    this.renderLeft();
    this.draw();
  }

  // ---------------------------------------------------------------- files
  private json(): string {
    return JSON.stringify(toJSON(this.level), null, 2) + '\n';
  }
  private download(): void {
    const a = el('a', { href: URL.createObjectURL(new Blob([this.json()], { type: 'application/json' })), download: `${this.level.name.replace(/[^\w-]+/g, '_') || 'level'}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }
  private load(raw: unknown): void {
    try {
      const l = normalize(raw as LevelData);
      this.edit(() => (this.level = l));
    } catch (e) {
      alert(String(e));
    }
  }
  private async openLevel(key: string): Promise<void> {
    const res = await fetch(`levels/${key}.json`);
    this.load(await res.json());
  }
  private importFile(): void {
    const i = el('input', { type: 'file', accept: '.json,application/json' });
    i.onchange = async () => {
      const f = i.files?.[0];
      if (f) this.load(JSON.parse(await f.text()));
    };
    i.click();
  }
  /** Shows the share link of the level (and copies it). */
  private shareBox = el('div', { className: 'help' });
  private async share(): Promise<void> {
    const t = T();
    if (this.problems.length) {
      this.shareBox.textContent = t.shareInvalid;
      return;
    }
    const link = shareLink(await encodeLevel(toJSON(this.level)));
    const input = el('input', { value: link, readOnly: true });
    input.onfocus = () => input.select();
    this.shareBox.replaceChildren(t.shared, input);
    void navigator.clipboard?.writeText(link).catch(() => undefined);
  }

  private play(): void {
    localStorage.setItem(PLAYTEST_KEY, JSON.stringify(toJSON(this.level)));
    window.location.href = `${window.location.pathname}?play=custom`;
  }

  // ---------------------------------------------------------------- input
  private cellOf(e: MouseEvent): [number, number] | null {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / this.cell);
    const y = Math.floor((e.clientY - r.top) / this.cell);
    return x >= 0 && y >= 0 && x < width(this.level) && y < depth(this.level) ? [x, y] : null;
  }

  private bindCanvas(): void {
    const c = this.canvas;
    c.oncontextmenu = (e) => e.preventDefault();
    c.onmousedown = (e) => {
      const p = this.cellOf(e);
      if (!p) return;
      this.down(p[0], p[1], e.button === 2);
    };
    c.onmousemove = (e) => {
      const p = this.cellOf(e);
      this.hover = p;
      if (p && this.painting) this.paint(p[0], p[1], e.buttons === 2);
      this.draw();
    };
    c.onmouseleave = () => {
      this.hover = null;
      this.draw();
    };
    window.addEventListener('mouseup', () => {
      if (this.painting) {
        this.painting = false;
        this.refresh();
      }
      if (this.tool === 'wind' && this.dragStart && this.hover) {
        const [x0, y0] = this.dragStart;
        const [x1, y1] = this.hover;
        this.edit(() => addWind(this.level, x0, y0, x1, y1, this.windDir, this.wind.strength, this.wind.on, this.wind.off));
      }
      this.dragStart = null;
    });
  }

  private paint(x: number, y: number, alt: boolean): void {
    const l = this.level;
    if (this.tool === 'height') setHeight(l, x, y, alt ? 0 : this.heightValue);
    else if (this.tool === 'material') setMaterial(l, x, y, alt ? null : this.material);
    else if (this.tool === 'erase') eraseAt(l, x, y);
    this.validate();
    this.draw();
  }

  private down(x: number, y: number, alt: boolean): void {
    const l = this.level;
    switch (this.tool) {
      case 'height':
      case 'material':
      case 'erase':
        this.snapshot();
        this.painting = true;
        this.paint(x, y, alt);
        return;
      case 'spawn':
        return this.edit(() => setSpawn(l, x, y));
      case 'exit':
        return this.edit(() => setExit(l, x, y));
      case 'bell':
        return this.edit(() => toggleBell(l, x, y, this.zVoid));
      case 'boss':
        return this.edit(() => toggleBoss(l, x, y));
      case 'enemy':
      case 'platform':
        if (alt) return this.finishPath();
        this.path.push([x, y]);
        this.draw();
        return;
      case 'lever': {
        const i = leverAt(l, x, y);
        if (alt) {
          if (i >= 0) this.edit(() => l.switches.splice(i, 1));
          this.lever = -1;
          return this.renderLeft();
        }
        if (i >= 0 || (this.lever < 0 && l.heights[y]![x]! > 0)) {
          if (i >= 0) this.lever = i;
          else this.edit(() => (this.lever = addLever(l, x, y)));
          this.renderLeft();
          this.draw();
          return;
        }
        if (this.lever >= 0) this.edit(() => toggleLeverCell(l, this.lever, x, y));
        return;
      }
      case 'wind':
        if (alt) return this.edit(() => (l.winds = l.winds.filter((w) => !(x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.d))));
        this.dragStart = [x, y];
        return;
      default:
        return this.edit(() => toggle(l, this.tool as CellKind, x, y, this.zVoid));
    }
  }

  private finishPath(): void {
    const path = this.path;
    this.path = [];
    if (path.length < 2) return this.draw();
    if (this.tool === 'enemy') this.edit(() => addEnemy(this.level, this.enemyType, path, this.speed));
    else this.edit(() => addPlatform(this.level, { ...this.plat, path, speed: this.speed }));
  }

  private onKey(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      return e.shiftKey ? this.redo() : this.undo();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      return this.redo();
    }
    if (e.key === 'Enter') return this.finishPath();
    if (e.key === 'Escape') {
      this.path = [];
      this.lever = -1;
      this.renderLeft();
      return this.draw();
    }
    if (/^[0-9]$/.test(e.key)) {
      this.heightValue = Number(e.key);
      return this.setTool('height');
    }
    const tl = TOOLS.find((x) => x.key === e.key.toLowerCase());
    if (tl) this.setTool(tl.id);
  }

  // ---------------------------------------------------------------- drawing
  private draw(): void {
    const l = this.level;
    const W = width(l);
    const D = depth(l);
    const main = this.canvas.parentElement;
    const avail = main ? Math.min(main.clientWidth - 32, (main.clientHeight || 800) - 32) : 600;
    this.cell = Math.max(18, Math.min(44, Math.floor(avail / Math.max(W, D))));
    const C = this.cell;
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== W * C * dpr || this.canvas.height !== D * C * dpr) {
      this.canvas.width = W * C * dpr;
      this.canvas.height = D * C * dpr;
      this.canvas.style.width = `${W * C}px`;
      this.canvas.style.height = `${D * C}px`;
    }
    const g = this.ctx;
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
        if (this.overlay && this.reach && ![...this.reach].some((k) => k.startsWith(`${x},${y},`))) {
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
      const sel = i === this.lever;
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
    const ENEMY_COLOR: Record<EnemyType, string> = { granchio: '#ff7050', riccio: '#c8a070', rana: '#80d050' };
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
    icon(ICONS.spawn!, l.spawn.x, l.spawn.y, 0.65);
    icon(ICONS.exit!, l.exit.x, l.exit.y, 0.65);

    // Path being drawn, wind being dragged, hover.
    if (this.path.length) drawPath(this.hover ? [...this.path, this.hover] : this.path, '#ffd27f');
    if (this.dragStart && this.hover) {
      const x = Math.min(this.dragStart[0], this.hover[0]);
      const y = Math.min(this.dragStart[1], this.hover[1]);
      g.strokeStyle = '#c8ffc8';
      g.lineWidth = 2;
      g.strokeRect(x * C, y * C, (Math.abs(this.dragStart[0] - this.hover[0]) + 1) * C, (Math.abs(this.dragStart[1] - this.hover[1]) + 1) * C);
      g.lineWidth = 1;
    }
    if (this.hover) {
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.strokeRect(this.hover[0] * C + 1, this.hover[1] * C + 1, C - 2, C - 2);
      g.lineWidth = 1;
      g.fillStyle = '#fff';
      g.font = `${Math.round(Math.max(11, C * 0.26))}px system-ui`;
      g.textAlign = 'left';
      g.fillText(`${this.hover[0]},${this.hover[1]}`, 4, D * C - 8);
      g.textAlign = 'center';
    }
  }
}
