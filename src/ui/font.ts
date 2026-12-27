import { THEME } from '../render/cartoon/theme';
import { DRAWN } from '../render/style';

/** Rounded, friendly faces first; any bold sans-serif will do. */
export const ROUNDED_FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Verdana", system-ui, sans-serif';

/** The style's own font, if any: a slanted, narrow one with capitals only. */
export const OWN_FONT = DRAWN ? THEME.font : undefined;
/** Face for titles, labels and the HUD: the style's own one (it has a single weight), or the rounded one in bold. */
export const DISPLAY_FONT = OWN_FONT ? { fontFamily: `"${OWN_FONT.family}", ${ROUNDED_FONT}`, fontStyle: 'normal', padding: { right: 4 } } : { fontFamily: ROUNDED_FONT, fontStyle: 'bold' };
/** Size of a label in the display font: narrow letters need a little more. */
export const displaySize = (px: number): number => Math.round(OWN_FONT ? px * 1.18 : px);

/** Longest wait for the style's font: without it the texts fall back to the rounded face. */
const TIMEOUT = 2500;

/** Loads the style's own font, if it has one. Texts are drawn once, so it must be there before the first scene. */
export function loadStyleFont(): Promise<void> | null {
  if (!OWN_FONT) return null;
  const face = new FontFace(OWN_FONT.family, `url(${OWN_FONT.url})`);
  const loaded = face.load().then((f) => void document.fonts.add(f), () => undefined);
  return Promise.race([loaded, new Promise<void>((done) => setTimeout(done, TIMEOUT))]);
}
