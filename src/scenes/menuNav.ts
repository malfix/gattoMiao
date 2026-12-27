import Phaser from 'phaser';
import { t } from '../core/i18n';
import { VIEW } from '../render/hidpi';

/** Tappable "‹ Back" in the top-left corner (touch screens have no Esc / B). */
export function addBackButton(scene: Phaser.Scene, onBack: () => void): Phaser.GameObjects.Text {
  return scene.add
    .text(16 + VIEW.left, 14, t('back'), { fontFamily: 'monospace', fontSize: '20px', color: '#cfc4dc', backgroundColor: '#00000044', padding: { x: 8, y: 4 } })
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', onBack);
}

/** Fixed menu buttons (standard mapping), independent of the gameplay remap so menus always work. */
export const NAV_BUTTONS = { confirm: 0, back: 1, start: 9, up: 12, down: 13 } as const;
const STICK_THRESHOLD = 0.5;

export interface MenuNavHandlers {
  move(delta: number): void;
  confirm(): void;
  back?(): void;
  /** Sees every gamepad button first; return true to consume it (e.g. while waiting for a remap). */
  padButton?(index: number): boolean;
  /** When true, navigation input (keys, d-pad, stick) is ignored. */
  blocked?(): boolean;
}

/**
 * Vertical-menu input for a scene: arrows / WASD, Enter / Space, Esc on the keyboard;
 * d-pad or left stick, A (or Start), B on the gamepad. Call `update()` from the scene's update.
 */
export class MenuNav {
  private prevStickDir = 0;

  constructor(
    private scene: Phaser.Scene,
    private h: MenuNavHandlers,
  ) {
    const kb = scene.input.keyboard!;
    const nav = (fn: () => void) => () => !h.blocked?.() && fn();
    kb.on('keydown-UP', nav(() => h.move(-1)));
    kb.on('keydown-W', nav(() => h.move(-1)));
    kb.on('keydown-DOWN', nav(() => h.move(1)));
    kb.on('keydown-S', nav(() => h.move(1)));
    kb.on('keydown-ENTER', nav(() => h.confirm()));
    kb.on('keydown-SPACE', nav(() => h.confirm()));
    kb.on('keydown-ESC', () => h.back?.());

    scene.input.gamepad?.on('down', (_pad: Phaser.Input.Gamepad.Gamepad, button: Phaser.Input.Gamepad.Button) => {
      if (h.padButton?.(button.index) || h.blocked?.()) return;
      if (button.index === NAV_BUTTONS.up) h.move(-1);
      else if (button.index === NAV_BUTTONS.down) h.move(1);
      else if (button.index === NAV_BUTTONS.confirm || button.index === NAV_BUTTONS.start) h.confirm();
      else if (button.index === NAV_BUTTONS.back) h.back?.();
    });
  }

  pad(): Phaser.Input.Gamepad.Gamepad | undefined {
    const gp = this.scene.input.gamepad;
    return gp && gp.total > 0 ? (gp.getPad(0) ?? undefined) : undefined;
  }

  /** Left stick moves the cursor, one step per push. */
  update(): void {
    const pad = this.pad();
    if (!pad || this.h.blocked?.()) {
      this.prevStickDir = 0;
      return;
    }
    const y = pad.leftStick.y;
    const dir = y > STICK_THRESHOLD ? 1 : y < -STICK_THRESHOLD ? -1 : 0;
    if (dir !== 0 && dir !== this.prevStickDir) this.h.move(dir);
    this.prevStickDir = dir;
  }
}
