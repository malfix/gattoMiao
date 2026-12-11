// Renders the app icons (PNG) from public/icons/icon.svg with headless Chromium.
// `node tools/build-icons.mjs` — rerun after editing the SVG. Output is committed.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const dir = new URL('../public/icons/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir), 'utf8');
// Maskable: launchers crop to a circle/squircle, so the artwork must sit in the central 80%.
const maskable = svg
  .replace('<rect width="512" height="512" rx="96" fill="#2b2533"/>', '<rect width="512" height="512" fill="#2b2533"/><g transform="translate(51.2 51.2) scale(0.8)">')
  .replace('</svg>', '</g></svg>');

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, src, size] of [
  ['icon-192.png', svg, 192],
  ['icon-512.png', svg, 512],
  ['maskable-512.png', maskable, 512],
  ['apple-touch-icon.png', maskable, 180],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: new URL(name, dir).pathname, omitBackground: true });
}
await browser.close();
console.log('icons written');
