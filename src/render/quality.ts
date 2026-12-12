import { storage } from '../systems/storage';

/** localStorage key of the "low quality" setting (read once at startup: changing it reloads the page). */
export const LOW_QUALITY_KEY = 'gattoMiao.lowQuality';

/**
 * Low quality, for slow phones: 1× canvas even on Retina screens, no decorations on the terrain,
 * no colour wash for the level's light, slower water animation.
 */
export const LOW_QUALITY = storage.get(LOW_QUALITY_KEY) === '1';
