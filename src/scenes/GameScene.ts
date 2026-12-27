import Phaser from 'phaser';
import { loadLevel } from './progressSummary';
import { setupView, VIEW } from '../render/hidpi';
import { INVULN_TIME, isSecretLevel, LEVELS, MAX_STEPS_PER_FRAME, NORMAL_SURFACE, STEP, SURFACES } from '../config';
import type { Box3 } from '../core/aabb';
import { isDashing, makeCat, NO_INPUT, placeCat, scratchHitbox, updateCat, type Cat, type CatEnv } from '../core/cat';
import { updraftAt, windAt } from '../core/mechanics';
import { cushionBounce } from '../core/cushion';
import { entityDepth } from '../core/depth';
import { getViewRotation, heightmapScreenBounds, setViewRotation, vecToView } from '../core/iso';
import { bodyBox } from '../core/physics';
import {
  loseLife,
  newLevelState,
  newRun,
  nextLevel,
  type LevelState,
  type RunState,
} from '../core/rules';
import { CollisionWorld } from '../core/world';
import { FROZEN, installDebug } from '../debug';
import { Breakable } from '../entities/Breakable';
import { CatView } from '../entities/CatView';
import { Bell } from '../entities/Bell';
import { PawPrint } from '../entities/PawPrint';
import { printSpots } from '../core/prints';
import { printStore } from '../systems/printStore';
import { Seagull } from '../entities/Seagull';
import { Drowning } from './game/drown';
import { Crumble } from '../entities/Crumble';
import { GhostView } from '../entities/GhostView';
import { GhostRecorder } from '../core/ghost';
import { ghostStore } from '../systems/ghostStore';
import { rivalGhostStore } from '../systems/rivalGhostStore';
import { statsStore } from '../systems/statsStore';
import { Cushion } from '../entities/Cushion';
import { MovingCushion } from '../entities/MovingCushion';
import { Tide } from '../entities/Tide';
import { Lever } from '../entities/Lever';
import { Wind } from '../entities/Wind';
import { Checkpoint } from '../entities/Checkpoint';
import { Exit } from '../entities/Exit';
import { Fish } from '../entities/Fish';
import { Hazard } from '../entities/Hazard';
import { MovingPlatform } from '../entities/MovingPlatform';
import { Roomba } from '../entities/Roomba';
import { fishTotal, heightAt, LevelError, parseLevel, type Level } from '../level/loader';
import type { CellPoint } from '../level/schema';
import { afterimage, dust, ring } from '../render/effects';
import { TerrainRenderer } from '../render/TerrainRenderer';
import { relayout } from '../render/relayout';
import { DRAWN_WATER } from '../render/cartoon/terrain';
import { DRAWN } from '../render/style';
import { audio } from '../systems/AudioSystem';
import { VIEW_CHANGED } from '../systems/fullscreen';
import { rumble } from '../systems/haptics';
import { landingAmount } from '../core/rumble';
import { trackLevel } from '../systems/analytics';
import { stepKindFor, type StepKind } from '../core/footsteps';
import { applyMood, iris } from '../render/transitions';
import { InputSystem } from '../systems/InputSystem';
import { progressStore } from '../systems/progressStore';
import { assistMode, catBreed, catSkin, keyBindings, screenEffects, showGhost } from '../systems/settings';
import { fillKeyHints } from '../core/keyBindings';
import { touchInput, touchLabels } from '../systems/touchInput';
import { CUSTOM_LEVEL, PLAYTEST_KEY } from '../editor/model';
import { splitKey, variantLevel, type VariantId } from '../core/variants';
import type { Life } from './game/life';
import { GLIDE_FALL } from '../core/powers';
import { buildEntities } from './game/build';
import { catFeedback } from './game/feedback';
import { scratchHits, stompHits } from './game/combat';
import { touchContacts } from './game/contacts';
import { checkTips } from './game/tips';
import { perfSample } from '../systems/perfMonitor';
import { NightMask } from '../render/night';
import type { LevelData } from '../level/schema';
import { galleryIdOf, galleryStore } from '../systems/galleryStore';
import { dailyDateOf, dailyStore } from '../systems/dailyStore';
import { dailyNameEn, generateDaily } from '../core/daily';
import { getLang, levelHints, levelName, t } from '../core/i18n';
import { LightBridge } from '../entities/LightBridge';
import { Balloon } from '../entities/Balloon';
import { THEME } from '../render/cartoon/theme';
import { DISPLAY_FONT } from '../ui/font';
import { CardBox } from '../entities/CardBox';
import { stepBoxes, type BoxPairState } from '../core/boxes';
import { bellCount, formatTime, levelStars, starString } from '../core/progress';

interface GameSceneData {
  levelKey: string;
}

/** Height at which enemies see the cat while it is a shadow: nowhere near them. */
const UNSEEN_Z = 999;

export type ToastKind = 'info' | 'title' | 'hint';

/** Events the HUD listens to on this scene's emitter. */
export const GAME_EVENTS = {
  toast: 'toast',
} as const;

/** drowning: fell into the water, struggling then sinking (scenes/game/drown.ts); the life is lost at the end. */
type Mode = 'play' | 'exiting' | 'dead' | 'drowning';

const CAMERA_PADDING = 96;
/** Deep water, behind the repeating water background (visible only during camera shake). */
const WATER_COLOR = DRAWN ? DRAWN_WATER : '#22657e';
const CAMERA_LERP = 0.12;
/** Camera aims this far below the cat (px), so more of what is above shows. */
const CAMERA_OFFSET_Y = 20;
/** View turn: quick dip to the water colour, the world is turned while hidden (ms). */
const TURN_FADE_OUT = 90;
const TURN_FADE_IN = 160;

export class GameScene extends Phaser.Scene {
  level?: Level;
  levelKey = 'level1';
  terrain?: TerrainRenderer;
  world?: CollisionWorld;
  cat?: Cat;
  run!: RunState;
  state?: LevelState;
  breakables: Breakable[] = [];
  fish: Fish[] = [];
  checkpoints: Checkpoint[] = [];
  roombas: Roomba[] = [];
  hazards: Hazard[] = [];
  platforms: MovingPlatform[] = [];
  cushions: (Cushion | MovingCushion)[] = [];
  tide?: Tide;
  crumbles: Crumble[] = [];
  lightBridges: LightBridge[] = [];
  boxPairs: BoxPairState[] = [];
  /** The two boxes of each pair, drawn. */
  cardBoxes: [CardBox, CardBox][] = [];
  levers: Lever[] = [];
  winds: Wind[] = [];
  bell?: Bell;
  prints: PawPrint[] = [];
  /** Paw prints of this level (0 in variants and custom levels). */
  printTotal = 0;
  seagull?: Seagull;
  ghost?: GhostView;
  /** A friend's ghost from a race link (core/ghostShare.ts), on its level. */
  rival?: { view: GhostView; name: string; time: number };
  private recorder = new GhostRecorder();
  cushionBoxes: Box3[] = [];
  /** Simulated seconds since the level started (drives wind gusts). */
  clock = 0;
  exit?: Exit;
  /** Meow, vases, powers and the friend (scenes/game/life.ts). */
  life?: Life;
  mode: Mode = 'play';
  private drowning?: Drowning;
  /** Seconds of invulnerability left. */
  invuln = 0;
  /** Play time in this level, seconds (pause and the exit animation excluded). */
  elapsed = 0;
  catView?: CatView;
  balloon?: Balloon;
  controls?: InputSystem;
  private accumulator = 0;
  stepCount = 0;
  lockedHintCooldown = 0;
  /** Debug/tests: simulation advances only through advance(), never with real time. */
  manualClock = false;
  /** Seconds left of hit-stop (simulation frozen, rendering continues). */
  freeze = 0;
  /** Lives lost in this level so far (for the no-hit star). */
  hits = 0;
  /** A view turn is fading out / in. */
  private turning = false;

  constructor() {
    super('Game');
  }

  /** Shipped level file behind the key, and the variant played (null = the level as is). */
  baseKey = 'level1';
  variant: VariantId | null = null;
  /** Cronometro variant: seconds allowed (null = no limit). */
  timeLimit: number | null = null;
  private night?: NightMask;

  init(data: GameSceneData): void {
    this.levelKey = data.levelKey ?? 'level1';
    ({ base: this.baseKey, variant: this.variant } = this.isCustom ? { base: this.levelKey, variant: null } : splitKey(this.levelKey));
    this.timeLimit = null;
    this.night = undefined;
    this.accumulator = 0;
    this.stepCount = 0;
    this.breakables = [];
    this.balloon = undefined;
    this.fish = [];
    this.checkpoints = [];
    this.roombas = [];
    this.hazards = [];
    this.platforms = [];
    this.cushions = [];
    this.tide = undefined;
    this.crumbles = [];
    this.lightBridges = [];
    this.boxPairs = [];
    this.cardBoxes = [];
    this.levers = [];
    this.winds = [];
    this.bell = undefined;
    this.prints = [];
    this.life = undefined;
    this.printTotal = 0;
    this.seagull = undefined;
    this.drowning = undefined;
    this.ghost = undefined;
    this.rival = undefined;
    this.recorder = new GhostRecorder();
    this.cushionBoxes = [];
    this.clock = 0;
    this.mode = 'play';
    this.invuln = 0;
    this.elapsed = 0;
    this.lockedHintCooldown = 0;
    this.freeze = 0;
    this.hits = 0;
    this.turning = false;
    this.state = undefined;
    this.cat = undefined;
  }

  preload(): void {
    if (!this.isCustom) loadLevel(this, this.baseKey);
  }

  /**
   * A level that is not one of the shipped ones: play-tested from the editor, or opened from a
   * share link (gallery). Read from localStorage; records do not count towards progress.
   */
  get isCustom(): boolean {
    return this.levelKey === CUSTOM_LEVEL || galleryIdOf(this.levelKey) !== null || dailyDateOf(this.levelKey) !== null;
  }

  /** Leaves a custom level: back to the editor (a separate page mode) or to the gallery. */
  leaveCustom(): void {
    if (this.levelKey === CUSTOM_LEVEL) {
      window.location.href = `${window.location.pathname}?editor`;
      return;
    }
    audio.duckMusic(false);
    this.scene.stop('Hud');
    this.scene.start(dailyDateOf(this.levelKey) ? 'Daily' : 'Gallery');
  }

  /** Raw JSON of a custom level. */
  private customData(): unknown {
    const id = galleryIdOf(this.levelKey);
    if (id) return galleryStore.get(id)?.level ?? null;
    const date = dailyDateOf(this.levelKey);
    if (date) return generateDaily(date);
    return JSON.parse(localStorage.getItem(PLAYTEST_KEY) ?? 'null');
  }

  /** Level name for the play statistics: daily and gallery levels are grouped, the editor's play-test is left out. */
  private get statsLevel(): string | null {
    if (this.levelKey === CUSTOM_LEVEL) return null;
    if (dailyDateOf(this.levelKey) !== null) return 'daily';
    if (galleryIdOf(this.levelKey) !== null) return 'gallery';
    return this.levelKey;
  }

  private track(what: 'start' | 'clear' | 'gameover'): void {
    const level = this.statsLevel;
    if (level) trackLevel(what, level);
  }

  create(): void {
    setupView(this);
    if (!this.registry.has('run')) this.registry.set('run', newRun(this.levelKey));
    this.run = this.registry.get('run') as RunState;

    try {
      const raw = this.isCustom ? this.customData() : this.cache.json.get(this.baseKey);
      this.level = parseLevel(this.variant ? variantLevel(raw as LevelData, this.variant) : raw);
    } catch (e) {
      this.showError(e instanceof LevelError ? e.message : String(e));
      return;
    }
    const level = this.level;
    // Every level starts in its authored view; only this scene ever turns it.
    setViewRotation(0, level.width, level.depth);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setViewRotation(0, 0, 0));
    // Custom levels borrow one of the level themes.
    audio.playMusic(this.isCustom ? LEVELS[(level.name.length + level.width) % LEVELS.length]! : this.baseKey);
    if (this.variant === 'cronometro') this.timeLimit = level.par ?? 60;
    audio.duckMusic(false);
    this.terrain = new TerrainRenderer(this, level);
    this.world = new CollisionWorld(level.heights);

    const spawn = this.cellTop(level.spawn);
    this.state = newLevelState(level.exit.requires, spawn, !!level.boss);
    this.track('start');
    buildEntities(this, level);

    this.cat = makeCat(spawn.x, spawn.y, spawn.z);
    const best = this.isCustom || !showGhost.get() ? null : ghostStore.get(this.levelKey);
    if (best) this.ghost = new GhostView(this, best, catBreed.get(), catSkin());
    const friend = this.isCustom || this.variant ? null : rivalGhostStore.get();
    if (friend && friend.level === this.levelKey)
      this.rival = { view: new GhostView(this, friend.ghost, catBreed.get(), catSkin(), 0xffb066, friend.name || t('race.friend')), name: friend.name || t('race.friend'), time: friend.ghost.time };
    this.catView = new CatView(this, catBreed.get(), level.heights, catSkin());
    this.catView.sync(this.cat, this.world);
    this.catView.onStep = () => audio.footstep(this.stepKind());
    this.catView.onLand = (k) => rumble('land', landingAmount(k));
    this.controls = new InputSystem(this);

    this.setupCamera(level);
    applyMood(this, level.mood);
    // Hidden paw prints (shipped levels only, not in variants or secret levels).
    if (!this.isCustom && !this.variant && !isSecretLevel(this.levelKey)) {
      const spots = printSpots(level);
      this.printTotal = spots.length;
      spots.forEach((p, i) => {
        if (!printStore.has(this.levelKey, i)) this.prints.push(new PawPrint(this, i, p.x + 0.5, p.y + 0.5, p.z));
      });
    }
    if (this.variant === 'notte') {
      const night = new NightMask(this, level.width, level.depth);
      this.night = night;
      // What matters stays findable in the dark: fish, the bell and the cat bed glow.
      for (const f of this.fish) night.glow(f.sprite, 0x9fe8ff, () => !f.collected);
      if (this.bell) night.glow(this.bell.sprite, 0xffd24a, () => !this.bell!.collected);
      night.glow(this.exit!.sprite, 0xffe0a0, () => true, 1.6);
      this.seagull?.markOverNight();
    }
    if (FROZEN) {
      this.tweens.timeScale = 0;
      this.time.timeScale = 0;
    } else iris(this, this.catView.sprite, true);
    if (!FROZEN) this.scene.launch('Hud');
    const day = dailyDateOf(this.levelKey);
    const title = day
      ? t('daily.title', { name: getLang() === 'en' ? dailyNameEn(level.name) : level.name, date: day })
      : levelName(this.baseKey, level.name) + (this.variant ? ` — ${t(`variant.${this.variant}`)}` : '');
    this.time.delayedCall(50, () => this.toast(title, 'title'));
    levelHints(this.baseKey, level.hints).forEach((h, i) => this.time.delayedCall(1600 + i * 2800, () => this.toast(fillKeyHints(h, keyBindings.get(), touchInput.active ? touchLabels() : undefined), 'hint')));
    installDebug(this);
  }

  update(_time: number, delta: number): void {
    if (!this.cat || !this.world || !this.controls) return;
    const dt = FROZEN ? 0 : delta / 1000;
    const turn = this.controls.consumeTurn();
    if (turn !== 0) this.turnView(turn);
    if (!FROZEN) this.terrain?.update(dt);
    if (!this.manualClock) {
      this.controls.poll();
      if (this.freeze > 0) {
        this.freeze = Math.max(0, this.freeze - dt);
        return;
      }
      this.accumulator = Math.min(this.accumulator + dt, STEP * MAX_STEPS_PER_FRAME);
      while (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.fixedUpdate();
      }
    }
    this.render(dt);
  }

  /** Camera look-ahead: leads the cat in the direction it runs, smoothly. */
  private lookAhead = { x: 0, y: 0 };
  private updateLookAhead(dt: number): void {
    const b = this.cat!.body;
    const LEAD = 0.28; // seconds of travel shown ahead
    const MAX = 90;
    const v = vecToView(b.vx, b.vy);
    const tx = Phaser.Math.Clamp((v.x - v.y) * 32 * LEAD, -MAX, MAX);
    const ty = Phaser.Math.Clamp((v.x + v.y) * 16 * LEAD, -MAX * 0.6, MAX * 0.6);
    const k = 1 - Math.exp(-dt * 3);
    this.lookAhead.x += (tx - this.lookAhead.x) * k;
    this.lookAhead.y += (ty - this.lookAhead.y) * k;
    this.cameras.main.setFollowOffset(-this.lookAhead.x, CAMERA_OFFSET_Y - this.lookAhead.y);
  }

  private render(dt: number): void {
    if (this.mode === 'play') this.updateLookAhead(Math.min(dt, 0.1));
    for (const p of this.platforms) p.render();
    for (const c of this.crumbles) c.render();
    this.seagull?.render();
    if (this.mode === 'play') {
      this.ghost?.update(this.elapsed);
      this.rival?.view.update(this.elapsed);
    }
    if (this.mode === 'exiting') return; // the exit tween owns the sprite now
    if (this.mode === 'drowning' && this.drowning) this.catView!.swim(this.cat!, this.drowning.frame, this.drowning.time, Math.min(dt, 0.1));
    else {
      // Blink while invulnerable.
      this.catView!.setAlpha(this.invuln > 0 && Math.floor(this.invuln * 12) % 2 === 0 ? 0.3 : 1);
      this.catView!.sync(this.cat!, this.world!, Math.min(dt, 0.1));
      const depth = this.catView!.sprite.depth;
      for (const b of this.breakables) b.sortAgainst(this.cat!.body, depth);
      for (const pair of this.cardBoxes) for (const b of pair) b.sortAgainst(this.cat!.body, depth);
    }
    this.life?.render(this.cat!.body, this.catView!.sprite);
    this.balloon?.follow(this.catView!.sprite.x, this.catView!.sprite.y);
    this.night?.follow(this.catView!.sprite.x, this.catView!.sprite.y, dt);
  }

  /**
   * Test hook (manual clock): runs exactly `seconds` of simulation now, independent of frame rate,
   * using the keys currently held. Hit-stop counts down in simulated time.
   */
  advance(seconds: number): void {
    // Like the real loop: nothing moves while the scene is paused.
    if (!this.cat || !this.controls || !this.sys.isActive()) return;
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i++) {
      this.controls.poll();
      if (this.freeze > 0) {
        this.freeze = Math.max(0, this.freeze - STEP);
        continue;
      }
      this.fixedUpdate();
    }
    this.render(0);
  }

  private fixedUpdate(): void {
    const cat = this.cat!;
    this.stepCount++;
    this.invuln = Math.max(0, this.invuln - STEP);
    this.lockedHintCooldown = Math.max(0, this.lockedHintCooldown - STEP);

    const input = this.mode === 'play' ? this.controls!.read() : NO_INPUT;
    if (this.mode === 'exiting') return;
    // Platforms move first so riders are carried by this step's displacement.
    for (const p of this.platforms) p.update(STEP);
    this.clock += STEP;
    for (const w of this.winds) if (w.update(STEP, this.clock)) audio.play('gust');
    for (const c of this.cushions) if (c instanceof MovingCushion) c.update(STEP);
    if (this.tide) {
      const before = this.tide.level;
      if (this.tide.update(this.clock) > 0 && before === 0) audio.play('tide');
    }
    const drowning = this.mode === 'drowning';
    // Light bridges follow the view before the cat moves (turning away drops it).
    if (this.lightBridges.length) {
      const view = getViewRotation();
      const catBox = bodyBox(cat.body);
      let lit = false;
      for (const b of this.lightBridges) if (b.update(STEP, view, catBox, this.life!.has('lucciola')) === 'on') lit = true;
      if (lit && this.stepCount > 1) audio.play('shimmer');
    }
    // In the water the cat is held at the surface by the drowning, not by physics.
    const prevZ = cat.body.z;
    const prevVz = cat.body.vz;
    const ev = drowning ? null : updateCat(cat, input, STEP, this.world!, this.catEnv());
    const standBox = bodyBox(cat.body);
    for (const c of this.crumbles) {
      const e = c.update(STEP, cat.body.grounded && cat.body.ground === c.solid, standBox);
      if (e === 'fell') {
        audio.play('crack');
        rumble('crumble');
      }
    }
    for (const r of this.roombas) r.update(STEP, cat.body.x, cat.body.y, this.life!.unseen ? UNSEEN_Z : cat.body.z);
    let bossHurt = false;
    if (this.seagull && (this.mode === 'play' || drowning)) {
      const w = this.world!;
      const r = this.seagull.update(STEP, cat.body, { catX: cat.body.x, catY: cat.body.y, groundAt: (x, y) => w.surfaceBelow(x, y, 99) ?? 0 });
      bossHurt = r.hurt;
      if (r.aimed) audio.play('screech');
      if (r.slammed) {
        audio.play('break');
        rumble('bossSlam');
        this.shake(220, 0.006);
      }
    }
    if (drowning) {
      if (this.drowning!.step(STEP)) this.endDrowning();
      return;
    }
    const view = this.catView!;
    if (this.mode !== 'play' || !ev) return;
    this.elapsed += STEP;
    this.recorder.sample(this.elapsed, cat.body.x, cat.body.y, cat.body.z);
    if (this.timeLimit !== null && this.elapsed >= this.timeLimit) return this.timeUp();
    statsStore.add('playTime', STEP);
    if (this.cushions.some((c) => c instanceof MovingCushion)) this.cushionBoxes = this.cushions.map((c) => c.box);
    const bounced = cushionBounce(cat, this.cushionBoxes, input.jumpHeld);
    if (bounced >= 0) {
      this.cushions[bounced]!.squish();
      audio.play('boing');
      rumble('bounce');
      ring(this, cat.body.x, cat.body.y, cat.body.z, entityDepth(cat.body.x, cat.body.y, cat.body.z, cat.body.r, 6));
    }
    catFeedback(this, ev);
    if (this.boxPairs.length) this.throughBoxes();

    scratchHits(this, ev);
    stompHits(this, prevZ, prevVz, input.jumpHeld);
    this.life!.update(input.meowPressed, scratchHitbox(cat), bodyBox(cat.body));
    if (isDashing(cat) && this.stepCount % 3 === 0) afterimage(this, view.sprite);

    touchContacts(this, bossHurt);
    if (this.stepCount % 60 === 0) {
      checkTips(this);
      const hint = perfSample(this.game.loop.actualFps);
      if (hint) this.toast(hint, 'hint');
    }
  }

  /** Cardboard boxes: in one, out of the other (core/boxes.ts decides when). */
  private throughBoxes(): void {
    const cat = this.cat!;
    const b = cat.body;
    const trip = stepBoxes(this.boxPairs, b);
    if (!trip) return;
    const [inBox, outBox] = this.cardBoxes[trip.pair]!;
    const entered = Math.abs(inBox.x + 0.5 - trip.from.x) < 0.01 && Math.abs(inBox.y + 0.5 - trip.from.y) < 0.01 ? inBox : outBox;
    const exited = entered === inBox ? outBox : inBox;
    const depthAt = (p: { x: number; y: number; z: number }) => entityDepth(p.x, p.y, p.z, 0.4, 6);
    dust(this, trip.from.x, trip.from.y, trip.from.z, depthAt(trip.from), 0.6);
    const fx = cat.facingX;
    const fy = cat.facingY;
    placeCat(cat, trip.to.x, trip.to.y, trip.to.z);
    cat.facingX = fx;
    cat.facingY = fy;
    this.catView!.reset();
    this.catView!.sync(cat, this.world!);
    dust(this, trip.to.x, trip.to.y, trip.to.z, depthAt(trip.to), 0.6);
    entered.bump();
    exited.bump();
    audio.play('box');
    rumble('box');
  }

  /** Cronometro: out of time. The level starts over (lives are kept). */
  private timeUp(): void {
    this.mode = 'dead';
    audio.play('hurt');
    this.toast(t('game.timeUp'), 'title');
    this.time.delayedCall(1400, () => this.scene.restart({ levelKey: this.levelKey }));
  }

  /** Ground under the cat (ice, mud...) and the wind on it, for this step. */
  private catEnv(): CatEnv {
    const b = this.cat!.body;
    let surface = NORMAL_SURFACE;
    if (b.grounded && !b.ground) surface = SURFACES[this.level!.materials[Math.floor(b.y)]?.[Math.floor(b.x)] ?? ''] ?? NORMAL_SURFACE;
    const push = this.winds.length ? windAt(this.level!.winds, this.clock, b.x, b.y) : { x: 0, y: 0 };
    const lift = this.winds.length ? updraftAt(this.level!.winds, this.clock, b.x, b.y, b.z) : 0;
    return { surface, pushX: push.x, pushY: push.y, assist: assistMode.get(), lift, glide: this.life!.has('piuma') ? GLIDE_FALL : 0 };
  }

  /** What the cat is walking on, for the footstep sound. */
  private stepKind(): StepKind {
    const b = this.cat!.body;
    return stepKindFor(this.level!.materials[Math.floor(b.y)]?.[Math.floor(b.x)], b.ground !== null);
  }

  /** Camera shake, unless screen effects are turned off in the settings. */
  shake(ms: number, intensity: number): void {
    if (screenEffects.get()) this.cameras.main.shake(ms, intensity);
  }

  /** The cat fell into open water: it struggles afloat, then sinks (and only then loses the life). */
  startDrowning(): void {
    if (this.mode !== 'play') return;
    this.mode = 'drowning';
    this.drowning = new Drowning(this);
  }

  private endDrowning(): void {
    this.drowning = undefined;
    this.mode = 'play';
    this.hurt(true);
  }

  /** Costs a life and respawns at the checkpoint, or ends the run. Falls ignore invulnerability. */
  hurt(fell = false): void {
    if (this.mode !== 'play' || (!fell && this.invuln > 0)) return;
    audio.play('hurt');
    rumble('hurt');
    this.hits++;
    statsStore.add('livesLost');
    // Assist mode: the hit still sends the cat back to the checkpoint, but costs no life.
    if (!assistMode.get() && loseLife(this.run) === 'game-over') {
      this.mode = 'dead';
      statsStore.add('gameOvers');
      this.track('gameover');
      statsStore.flush();
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        if (this.isCustom) return this.leaveCustom();
        this.scene.stop('Hud');
        this.scene.start('GameOver');
      });
      return;
    }
    const c = this.state!.checkpoint;
    placeCat(this.cat!, c.x, c.y, c.z);
    this.life!.endPower();
    this.catView!.reset();
    this.invuln = INVULN_TIME;
    if (screenEffects.get()) this.cameras.main.flash(150, 255, 120, 120);
    this.shake(200, 0.008);
    if (DRAWN && THEME.balloons) this.say(t('game.hurt'));
    else this.toast(t('game.hurt'));
  }

  completeLevel(): void {
    this.track('clear');
    rumble('clear');
    this.mode = 'exiting';
    this.catView!.hideExtras();
    const sprite = this.catView!.sprite;
    const state = this.state!;
    const level = this.level!;
    const gid = galleryIdOf(this.levelKey);
    const day = dailyDateOf(this.levelKey);
    const galleryBest = gid ? galleryStore.complete(gid, this.elapsed, state.fish) : day ? dailyStore.complete(day, this.elapsed) : false;
    const r = this.isCustom
      ? { newBestTime: galleryBest, newBestFish: false, newNoHit: false, newBell: false }
      : progressStore.complete(this.levelKey, { fish: state.fish, time: this.elapsed, hits: this.hits, bell: !!this.bell?.collected });
    if (!this.isCustom) {
      ghostStore.offer(this.levelKey, this.recorder.finish(this.elapsed));
      statsStore.add('levelsCompleted');
      statsStore.flush();
    }
    // Stars of this run (the saved ones may be more: they accumulate across runs).
    const run = levelStars({ bestFish: state.fish, bestTime: this.elapsed, noHit: this.hits === 0, bell: false }, fishTotal(level), level.par);
    this.toast(t('game.complete', { stars: starString(run) }), 'title');
    const records = [r.newBestTime && t('game.recordTime'), r.newBestFish && t('game.recordFish'), r.newNoHit && t('game.recordNoHit')].filter(Boolean);
    const par = level.par !== null ? t('game.par', { time: formatTime(level.par) }) : '';
    const summary = t('game.summary', { time: formatTime(this.elapsed), par, fish: state.fish, total: fishTotal(level), hits: this.hits });
    this.toast(records.length ? t('game.record', { what: records.join(', '), summary }) : summary);
    if (this.rival) {
      const diff = this.elapsed - this.rival.time;
      this.toast(diff < 0 ? t('race.won', { name: this.rival.name, diff: Math.abs(diff).toFixed(1) }) : t('race.lost', { name: this.rival.name, diff: diff.toFixed(1) }), 'title');
    }
    if ('newBell' in r && r.newBell) this.toast(t('game.bellSaved', { n: bellCount(progressStore.get(), LEVELS), total: LEVELS.length }), 'title');
    audio.play('checkpoint');
    this.tweens.add({ targets: sprite, scale: 0, alpha: 0, duration: 500, ease: 'Back.In' });
    this.time.delayedCall(this.isCustom ? 1500 : 700, () => iris(this, sprite, false));
    this.time.delayedCall(this.isCustom ? 2200 : 1400, () => {
      if (this.isCustom) return this.leaveCustom();
      if (this.variant || isSecretLevel(this.levelKey)) {
        this.scene.stop('Hud');
        this.scene.start(this.variant ? 'Map' : 'Album');
        return;
      }
      const next = nextLevel(LEVELS, this.levelKey);
      if (next) {
        this.scene.restart({ levelKey: next });
      } else {
        this.scene.stop('Hud');
        this.scene.start('Win');
      }
    });
  }

  /** The cat says it, in a balloon. */
  /** The cat's voice: a balloon in the comic, letters that float up in the other styles. */
  shout(text: string): void {
    if (DRAWN && THEME.balloons) return this.say(text);
    const { x, y } = this.catView!.sprite;
    const label = this.add
      .text(x, y - 46, text.toUpperCase(), { ...DISPLAY_FONT, fontSize: '20px', color: '#fff4dc', stroke: DRAWN ? THEME.textEdge : '#1d1a24', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(2e7);
    this.tweens.add({ targets: label, y: y - 74, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Quad.Out', onComplete: () => label.destroy() });
  }

  private say(text: string): void {
    this.balloon?.destroy();
    this.balloon = new Balloon(this, text);
    this.balloon.follow(this.catView!.sprite.x, this.catView!.sprite.y);
  }

  toast(text: string, kind: ToastKind = 'info'): void {
    this.events.emit(GAME_EVENTS.toast, text, kind);
  }

  /** Centre of a cell's top surface. */
  cellTop(p: CellPoint): { x: number; y: number; z: number } {
    return { x: p.x + 0.5, y: p.y + 0.5, z: heightAt(this.level!, p.x, p.y) };
  }

  /** Debug/test helper. */
  teleport(x: number, y: number, z: number): void {
    // Out of the water too: a teleport is a fresh start (tests, level authoring).
    if (this.mode === 'drowning') {
      this.drowning = undefined;
      this.mode = 'play';
    }
    placeCat(this.cat!, x, y, z);
    this.catView!.reset();
    this.catView!.sync(this.cat!, this.world!);
  }

  /** Current view rotation, quarter turns clockwise (0 = as the level was authored). */
  get viewRotation(): number {
    return getViewRotation();
  }

  /**
   * Turns the view by `quarters` quarter turns (clockwise positive), with a quick fade.
   * Ignored outside normal play and while a turn is already showing.
   */
  turnView(quarters: number): void {
    if (this.turning || this.mode !== 'play' || !this.level || quarters % 4 === 0) return;
    const cam = this.cameras.main;
    if (FROZEN || !screenEffects.get()) {
      this.applyTurn(quarters);
      return;
    }
    this.turning = true;
    const { red: r, green: g, blue: b } = Phaser.Display.Color.HexStringToColor(WATER_COLOR);
    cam.fadeOut(TURN_FADE_OUT, r, g, b);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.turning = false;
      // Died or finished while fading: those own the camera now.
      if (this.mode !== 'play') return;
      this.applyTurn(quarters);
      cam.fadeIn(TURN_FADE_IN, r, g, b);
    });
  }

  /**
   * Turns the view now: the terrain is rebuilt (which faces show depends on the view), things
   * placed once move to their new spot, and the camera keeps the cat where it was on screen.
   */
  applyTurn(quarters: number): void {
    const level = this.level;
    if (!level || !this.cat || !this.world || !this.catView) return;
    const cam = this.cameras.main;
    const before = { x: this.catView.sprite.x, y: this.catView.sprite.y };
    setViewRotation(getViewRotation() + quarters, level.width, level.depth);
    this.terrain?.destroy();
    this.terrain = new TerrainRenderer(this, level);
    relayout(this);
    // Things that move are re-projected every step or frame; draw them at once, facing right.
    for (const r of this.roombas) r.redraw();
    for (const c of this.cushions) if (c instanceof MovingCushion) c.redraw();
    for (const p of this.platforms) p.render();
    for (const c of this.crumbles) c.render();
    this.seagull?.render();
    this.catView.sync(this.cat, this.world);
    this.setCameraBounds(level);
    // Keep the cat at the same place on screen: the world swings around it.
    cam.setScroll(cam.scrollX + this.catView.sprite.x - before.x, cam.scrollY + this.catView.sprite.y - before.y);
  }

  private setupCamera(level: Level): void {
    const cam = this.cameras.main;
    this.setCameraBounds(level);
    cam.setBackgroundColor(WATER_COLOR);
    cam.startFollow(this.catView!.sprite, true, CAMERA_LERP, CAMERA_LERP, 0, CAMERA_OFFSET_Y);
    // A wider or narrower view (full screen, browser bars) needs new bounds and more water.
    const onView = () => this.setCameraBounds(level);
    this.game.events.on(VIEW_CHANGED, onView);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(VIEW_CHANGED, onView));
  }

  /** Camera bounds around the level as the current view shows it, and the water under it. */
  private setCameraBounds(level: Level): void {
    const cam = this.cameras.main;
    const b = heightmapScreenBounds(level.heights);
    // Pad, then grow to at least the viewport (in world units: the camera is zoomed by DPR) so small levels stay centred.
    let x = b.x - CAMERA_PADDING;
    let y = b.y - CAMERA_PADDING;
    let w = b.width + CAMERA_PADDING * 2;
    let h = b.height + CAMERA_PADDING * 2;
    if (w < cam.displayWidth) {
      x -= (cam.displayWidth - w) / 2;
      w = cam.displayWidth;
    }
    if (h < cam.displayHeight) {
      y -= (cam.displayHeight - h) / 2;
      h = cam.displayHeight;
    }
    cam.setBounds(x, y, w, h);
    this.terrain?.addWaterBackground(x, y, w, h);
  }

  private showError(message: string): void {
    console.error(message);
    this.add
      .text(16, 16, message, { fontFamily: 'monospace', fontSize: '14px', color: '#ff8080', wordWrap: { width: VIEW.width - 32 } })
      .setScrollFactor(0);
  }
}
