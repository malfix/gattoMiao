import { storage } from '../systems/storage';

/**
 * Graphics style, chosen by the player. Read once at startup, like the quality (render/quality.ts):
 * textures are generated at boot for the current style only, so changing it reloads the page.
 */
export const GRAPHICS_STYLES = ['classic', 'cartoon', 'pastel', 'comic'] as const;
export type GraphicsStyle = (typeof GRAPHICS_STYLES)[number];
export const STYLE_KEY = 'gattoMiao.style';

export const parseStyle = (raw: string | null): GraphicsStyle => (GRAPHICS_STYLES as readonly (string | null)[]).includes(raw) ? (raw as GraphicsStyle) : 'classic';

export const STYLE: GraphicsStyle = parseStyle(storage.get(STYLE_KEY));
/** Cartoon, pastel and comic: same drawings, each with its theme (cartoon/theme.ts). */
export const DRAWN = STYLE !== 'classic';
/** False until the player has picked a style (the menu then asks once). */
export const styleChosen = (): boolean => storage.get(STYLE_KEY) !== null;
