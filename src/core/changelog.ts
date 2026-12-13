/** What's new, newest first (shown once in the menu after an update). */
export interface Release {
  version: string;
  it: string[];
  en: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.5.0',
    it: [
      'Menu nuovo: continua da dove eri, schede, progressi in alto',
      'Mondo 3: la città dei canali (tegole, comignoli, corde, gatti rivali)',
      'Sfida del giorno con medaglie e serie; sfida un amico col tuo fantasma',
      'Colori per daltonici e nuovi strumenti nell’editor',
    ],
    en: [
      'New menu: carry on where you left off, cards, progress at the top',
      'World 3: the canal town (roof tiles, chimneys, ropes, rival cats)',
      'Daily challenge with medals and streaks; race a friend’s ghost',
      'Colour-blind colours and new editor tools',
    ],
  },
];

/** Version of this build (vite define; falls back in tests). */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
