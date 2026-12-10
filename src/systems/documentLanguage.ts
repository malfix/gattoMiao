import { getLang, t } from '../core/i18n';

/** Updates the page outside the canvas: <html lang> and the "turn your phone" notice. */
export function applyDocumentLanguage(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = getLang();
  const rotate = document.getElementById('rotate');
  if (rotate) rotate.textContent = t('rotate');
}
