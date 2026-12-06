import Phaser from 'phaser';
import { DEBUG } from '../debug';
import { generatePlaceholderTextures } from '../render/placeholders';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generatePlaceholderTextures(this);
    // Debug mode (tests, level authoring) skips the menu: ?debug=1[&level=level2], or ?debug=1&menu to see it.
    const q = new URLSearchParams(window.location.search);
    if (DEBUG && !q.has('menu')) this.scene.start('Game', { levelKey: q.get('level') ?? 'level1' });
    else this.scene.start('Menu');
  }
}
