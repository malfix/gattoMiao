/**
 * Anonymous play statistics with GoatCounter (https://www.goatcounter.com): no cookies, no
 * script from another site, nothing stored on the device. The game calls GoatCounter's /count
 * endpoint itself, which keeps only the path, the screen size and a daily-rotated hash of IP and
 * browser to tell visitors apart.
 *
 * Nothing is sent when no site code is configured, when the player turns "Anonymous statistics"
 * off in the settings, with Do Not Track on, on localhost, in debug mode or under automation
 * (tests).
 */
import { GOATCOUNTER_CODE } from '../config';
import { APP_VERSION } from '../core/changelog';
import { analyticsEnabled } from './settings';

function allowed(): boolean {
  if (!GOATCOUNTER_CODE || !analyticsEnabled.get()) return false;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (navigator.doNotTrack === '1' || navigator.webdriver) return false;
  const { hostname, search } = window.location;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local')) return false;
  return !new URLSearchParams(search).has('debug');
}

function send(path: string, title: string, event: boolean): void {
  if (!allowed()) return;
  const q = new URLSearchParams({
    p: path,
    t: title,
    e: event ? 'true' : 'false',
    s: `${screen.width},${screen.height},${window.devicePixelRatio || 1}`,
    rnd: Math.random().toString(36).slice(2),
  });
  if (!event && document.referrer) q.set('r', document.referrer);
  const url = `https://${GOATCOUNTER_CODE}.goatcounter.com/count?${q}`;
  try {
    if (navigator.sendBeacon?.(url)) return;
  } catch {
    // Fall back to an image request below.
  }
  new Image().src = url;
}

/** Installed as an app (home screen / desktop) rather than opened in a browser tab. */
const installed = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

/** Once per launch: a visit, plus an event with the version and whether it runs as an app. */
export function trackLaunch(): void {
  send('/', 'gattoMiao', false);
  send(`launch/v${APP_VERSION}/${installed() ? 'app' : 'web'}`, 'Avvio', true);
}

/** Level events: start, clear, game over. `level` is a level key or 'daily' / 'gallery'. */
export function trackLevel(what: 'start' | 'clear' | 'gameover', level: string): void {
  send(`level/${level}/${what}`, `${level} ${what}`, true);
}

/** Once per launch: the median frame rate over the first seconds of play, bucketed, and the quality setting. */
export function trackPerf(bucket: string, low: boolean): void {
  send(`perf/fps-${bucket}/${low ? 'low' : 'high'}`, `fps ${bucket}`, true);
}
