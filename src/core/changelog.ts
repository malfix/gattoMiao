/** What's new, newest first (shown once in the menu after an update). */
export interface Release {
  version: string;
  it: string[];
  en: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.6.0',
    it: [
      'Ruota la vista di 90° con Q/E, LB/RB o i tasti ⟲ ⟳ (lo scatto resta sul tasto B)',
      'Gabbiano e corvo ridisegnati: volano davvero, si tuffano in picchiata e perdono piume',
      'Se cadi in acqua il gatto prova a stare a galla schizzando ovunque, poi va a fondo',
    ],
    en: [
      'Turn the view 90° with Q/E, LB/RB or the ⟲ ⟳ buttons (dash stays on B)',
      'Seagull and crow redrawn: they really fly, dive at you and lose feathers',
      'Falling into the water, the cat struggles to stay afloat, splashing everywhere, then sinks',
    ],
  },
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
