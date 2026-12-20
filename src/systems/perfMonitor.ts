import { makePerfWatch, samplePerf } from '../core/perf';
import { t } from '../core/i18n';
import { LOW_QUALITY } from '../render/quality';
import { trackPerf } from './analytics';
import { storage } from './storage';

/** Set once the "slow? try low quality" hint was shown on this device. */
const HINT_KEY = 'gattoMiao.perfHint';

/** One watch per launch: the FPS bucket is reported once, whatever the number of levels played. */
const watch = makePerfWatch();

/**
 * Feeds one FPS sample (call once per second of play). Returns a hint to show, the first time on
 * this device that the game runs slow in high quality, or null.
 */
export function perfSample(fps: number): string | null {
  if (typeof document !== 'undefined' && document.hidden) return null;
  // Headless test browsers run slow: no hint toasts in the middle of the e2e tests.
  if (typeof navigator !== 'undefined' && navigator.webdriver) return null;
  const ev = samplePerf(watch, fps);
  if (ev.bucket) trackPerf(ev.bucket, LOW_QUALITY);
  if (!ev.slow || LOW_QUALITY || storage.get(HINT_KEY)) return null;
  storage.set(HINT_KEY, '1');
  return t('game.perfHint');
}
