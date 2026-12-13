import { colorblind } from '../systems/settings';

/**
 * Colours for "good / go" and "bad / danger" cues (ledge marker, open exit, active plate, boss
 * target). With the colour-blind setting: blue and orange (told apart with every common colour
 * vision deficiency) instead of green and red.
 */
export const goodColor = (): number => (colorblind.get() ? 0x4fa3ff : 0x7cff8a);
export const badColor = (): number => (colorblind.get() ? 0xffb000 : 0xff6a5a);
export const goodCss = (): string => (colorblind.get() ? '#7fbfff' : '#9ff59f');
