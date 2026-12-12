import { touchInput } from './touchInput';
import { vibration } from './settings';

/** Short vibration on phones (when playing with touch and the setting is on). Silently does nothing elsewhere. */
export function buzz(ms: number | number[]): void {
  if (!touchInput.active || !vibration.get()) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    // not allowed (no user gesture yet, or unsupported)
  }
}
