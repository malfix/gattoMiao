import { RUMBLE, scaleRumble, type RumbleEffect, type RumbleName } from '../core/rumble';
import { touchInput } from './touchInput';
import { vibrationLevel } from './settings';

/** A gamepad counts as "the controller in use" for this long after its last input, ms. */
const PAD_RECENT_MS = 15000;

let padIndex = -1;
let padUsedAt = -Infinity;

/** Called by the input system whenever a gamepad is used, so rumble goes to that pad. */
export function notePadUse(index: number): void {
  padIndex = index;
  padUsedAt = performance.now();
}

interface Actuator {
  playEffect?: (type: string, params: { duration: number; strongMagnitude: number; weakMagnitude: number; startDelay?: number }) => Promise<unknown>;
}

function actuatorOf(index: number): Actuator | undefined {
  try {
    const gp = navigator.getGamepads?.()[index];
    return (gp as (Gamepad & { vibrationActuator?: Actuator }) | null)?.vibrationActuator ?? undefined;
  } catch {
    return undefined;
  }
}

function playOnPad(index: number, e: RumbleEffect): boolean {
  const act = actuatorOf(index);
  if (!act?.playEffect) return false;
  act.playEffect('dual-rumble', { duration: e.ms, strongMagnitude: e.strong, weakMagnitude: e.weak }).catch(() => {});
  return true;
}

function vibratePhone(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // not allowed (no user gesture yet, or unsupported)
  }
}

/**
 * Force feedback for a game event (core/rumble.ts has the table): on the gamepad in use, else on
 * a phone played by touch. `amount` 0..1 scales events of variable strength (hard landings).
 * Silently does nothing without a rumble-capable device or with vibration set to 0.
 */
export function rumble(name: RumbleName, amount = 1): void {
  const e = scaleRumble(RUMBLE[name], vibrationLevel.get(), amount);
  if (!e) return;
  if (padIndex >= 0 && performance.now() - padUsedAt < PAD_RECENT_MS && playOnPad(padIndex, e)) return;
  if (touchInput.active && e.phone !== undefined) vibratePhone(e.phone);
}

/** Sample rumble for the settings screen: every connected pad, or the phone. */
export function previewRumble(): void {
  const e = scaleRumble(RUMBLE.enemyHit, vibrationLevel.get());
  if (!e) return;
  let played = false;
  try {
    for (const gp of navigator.getGamepads?.() ?? []) if (gp && playOnPad(gp.index, e)) played = true;
  } catch {
    // no Gamepad API
  }
  if (!played && touchInput.active) vibratePhone(40);
}

/** Short vibration on phones (touch buttons), when playing with touch and vibration is on. */
export function buzz(ms: number | number[]): void {
  if (!touchInput.active || vibrationLevel.get() === 0) return;
  vibratePhone(ms);
}
