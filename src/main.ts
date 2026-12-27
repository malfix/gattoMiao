import Phaser from 'phaser';
import { DPR, VIEW } from './render/hidpi';
import type { Voice } from './core/music';
import { renderMusic } from './systems/AudioSystem';
import { applyDocumentLanguage } from './systems/documentLanguage';
import './systems/settings'; // applies the saved / browser language before any scene runs
import { BootScene } from './scenes/BootScene';
import { trackLaunch } from './systems/analytics';
import { setupFullscreen } from './systems/fullscreen';
import { GameOverScene, WinScene } from './scenes/EndScenes';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { LevelSelectScene } from './scenes/LevelSelectScene';
import { MenuScene } from './scenes/MenuScene';
import { OptionsScene } from './scenes/OptionsScene';
import { CatSelectScene } from './scenes/CatSelectScene';
import { StatsScene } from './scenes/StatsScene';
import { SettingsScene } from './scenes/SettingsScene';
import { GalleryScene, importLevelCode } from './scenes/GalleryScene';
import { MapScene } from './scenes/MapScene';
import { AlbumScene } from './scenes/AlbumScene';
import { DailyScene } from './scenes/DailyScene';
import { FriendsScene } from './scenes/FriendsScene';
import { StyleScene } from './scenes/StyleScene';
import { codeFromText } from './core/levelCode';
import { decodeGhost, ghostCodeFromText } from './core/ghostShare';
import { rivalGhostStore } from './systems/rivalGhostStore';
import { galleryKey } from './systems/galleryStore';

applyDocumentLanguage();

declare global {
  interface Window {
    /** Level to start right after boot (a shared level just imported). */
    __playLevel?: string;
  }
}

const params = new URLSearchParams(window.location.search);
if (params.has('editor')) {
  // Level editor: a page of its own, no game running.
  void import('./editor/EditorApp').then(({ EditorApp }) => new EditorApp(document.getElementById('game')!));
} else if (window.location.hash.startsWith('#ghost=')) {
  // Ghost race link: keep the friend's ghost and go straight to its level.
  const code = ghostCodeFromText(window.location.hash);
  history.replaceState(null, '', window.location.pathname + window.location.search);
  void (code ? decodeGhost(code).catch(() => null) : Promise.resolve(null)).then((g) => {
    if (g) rivalGhostStore.set(g);
    startGame(g?.level);
  });
} else if (window.location.hash.startsWith('#lvl=')) {
  // Share link: import the level into the gallery, then play it straight away.
  const code = codeFromText(window.location.hash);
  history.replaceState(null, '', window.location.pathname + window.location.search);
  void (code ? importLevelCode(code) : Promise.resolve(null)).then((id) => startGame(id ? galleryKey(id) : undefined));
} else startGame();

/** Boots the game; `playLevel` skips the menu and starts that level (shared links). */
function startGame(playLevel?: string): void {
  if (playLevel) window.__playLevel = playLevel;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    // Design size × DPR: more canvas pixels on Retina screens; scenes zoom their camera to match.
    width: VIEW.width * DPR,
    height: VIEW.height * DPR,
    backgroundColor: '#2b2533',
    pixelArt: false,
    render: {
      // Everything is a textured sprite (no geometry edges to smooth): MSAA on the WebGL context
      // would only multiply the cost of every pixel.
      antialiasGL: false,
      // Prefer the discrete GPU on dual-GPU laptops.
      powerPreference: 'high-performance',
    },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { gamepad: true },
    scene: [BootScene, MenuScene, LevelSelectScene, OptionsScene, CatSelectScene, StatsScene, SettingsScene, GalleryScene, MapScene, AlbumScene, DailyScene, StyleScene, FriendsScene, GameScene, HudScene, WinScene, GameOverScene],
  });

  setupFullscreen(game);

  // Anonymous play statistics (off without a GoatCounter code, in debug, under DNT; see systems/analytics.ts).
  if (!playLevel) trackLaunch();

  // Offline play / installable app. Not in debug: tests intercept requests that a worker would bypass.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && !new URLSearchParams(window.location.search).has('debug')) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js'));
  }

  if (new URLSearchParams(window.location.search).has('debug')) {
    (window as unknown as { __game: Phaser.Game }).__game = game;
    // Offline music render for tests / listening: stats + a 16-bit WAV as base64.
    (window as unknown as { __music: unknown }).__music = {
      async render(themeId: string, seconds: number, only?: Voice) {
        const buf = await renderMusic(themeId, seconds, only);
        const d = buf.getChannelData(0);
        let peak = 0;
        let sum = 0;
        for (const v of d) {
          peak = Math.max(peak, Math.abs(v));
          sum += v * v;
        }
        return { peak, rms: Math.sqrt(sum / d.length), wav: toWavBase64(d, buf.sampleRate) };
      },
    };
  }
}

function toWavBase64(samples: Float32Array, rate: number): string {
  const bytes = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o: number, t: string) => [...t].forEach((c, i) => bytes.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  bytes.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVEfmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true); // PCM
  bytes.setUint16(22, 1, true); // mono
  bytes.setUint32(24, rate, true);
  bytes.setUint32(28, rate * 2, true);
  bytes.setUint16(32, 2, true);
  bytes.setUint16(34, 16, true);
  str(36, 'data');
  bytes.setUint32(40, samples.length * 2, true);
  // Normalise to -1 dBFS for listening: in-game the music is much quieter (master × music volume).
  let peak = 1e-9;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const k = 0.89 / peak;
  samples.forEach((v, i) => bytes.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * k)) * 32767, true));
  let bin = '';
  const u8 = new Uint8Array(bytes.buffer);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(bin);
}
