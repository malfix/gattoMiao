import Phaser from 'phaser';
import { DEBUG } from '../debug';
import { CUSTOM_LEVEL } from '../editor/model';
import { generatePlaceholderTextures } from '../render/placeholders';
import { styleChosen } from '../render/style';
import { loadStyleFont } from '../ui/font';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generatePlaceholderTextures(this);
    const font = loadStyleFont();
    if (font) void font.then(() => this.start());
    else this.start();
  }

  private start(): void {
    // Debug mode (tests, level authoring) skips the menu: ?debug=1[&level=level2], or ?debug=1&menu to see it.
    const q = new URLSearchParams(window.location.search);
    // Play-testing a level from the editor.
    if (q.get('play') === CUSTOM_LEVEL) this.scene.start('Game', { levelKey: CUSTOM_LEVEL });
    else if (window.__playLevel) this.scene.start('Game', { levelKey: window.__playLevel });
    else if (DEBUG && !q.has('menu')) this.scene.start('Game', { levelKey: q.get('level') ?? 'level1' });
    else this.scene.start(styleChosen() || DEBUG ? 'Menu' : 'Style');
  }
}
