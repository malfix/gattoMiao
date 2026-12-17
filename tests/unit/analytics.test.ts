import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/config', async (orig) => ({ ...(await orig<typeof import('../../src/config')>()), GOATCOUNTER_CODE: 'gattomiao' }));

const beacons: string[] = [];

function browser(opts: { host?: string; search?: string; dnt?: string; webdriver?: boolean } = {}) {
  vi.stubGlobal('window', { location: { hostname: opts.host ?? 'malfix.github.io', search: opts.search ?? '' }, devicePixelRatio: 2, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('navigator', { doNotTrack: opts.dnt ?? null, webdriver: opts.webdriver ?? false, sendBeacon: (u: string) => (beacons.push(u), true) });
  vi.stubGlobal('screen', { width: 1280, height: 800 });
  vi.stubGlobal('document', { referrer: '' });
}

describe('anonymous statistics', () => {
  beforeEach(() => {
    beacons.length = 0;
    vi.resetModules();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('counts a launch and level events on GoatCounter', async () => {
    browser();
    const { trackLaunch, trackLevel } = await import('../../src/systems/analytics');
    trackLaunch();
    trackLevel('clear', 'level3');
    expect(beacons).toHaveLength(3);
    const urls = beacons.map((u) => new URL(u));
    expect(urls.every((u) => u.origin === 'https://gattomiao.goatcounter.com' && u.pathname === '/count')).toBe(true);
    expect(urls[0]!.searchParams.get('p')).toBe('/');
    expect(urls[0]!.searchParams.get('e')).toBe('false');
    expect(urls[1]!.searchParams.get('p')).toMatch(/^launch\/v[\d.]+\/web$/);
    expect(urls[2]!.searchParams.get('p')).toBe('level/level3/clear');
    expect(urls[2]!.searchParams.get('e')).toBe('true');
  });

  it('sends nothing with Do Not Track, on localhost, in debug mode or under automation', async () => {
    for (const opts of [{ dnt: '1' }, { host: 'localhost' }, { search: '?debug=1' }, { webdriver: true }]) {
      browser(opts);
      vi.resetModules();
      const { trackLaunch } = await import('../../src/systems/analytics');
      trackLaunch();
    }
    expect(beacons).toEqual([]);
  });

  it('sends nothing once the player turns it off', async () => {
    browser();
    const { analyticsEnabled } = await import('../../src/systems/settings');
    const { trackLevel } = await import('../../src/systems/analytics');
    analyticsEnabled.set(false);
    trackLevel('start', 'level1');
    analyticsEnabled.set(true);
    expect(beacons).toEqual([]);
  });
});
