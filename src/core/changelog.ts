/** What's new, newest first (shown once in the menu after an update). */
export interface Release {
  version: string;
  it: string[];
  en: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '0.9.0',
    it: [
      'La festa della luna: dieci gatti da incontrare, due per mondo, ognuno con un piccolo favore da chiedere (menu → Altro…)',
      'Tasto MIAO (L, Y sul gamepad): sveglia gli amici e distrae i nemici',
      'Vasi da buttare giù: colpiscono chi sta sotto e tengono premute le pedane',
      'Un potere per mondo: erba gatta, gomitolo, piuma, lucciola e ombra',
      'Vasi e poteri anche nell’editor',
    ],
    en: [
      'The moon party: ten cats to meet, two per world, each with a small favour to ask (menu → More…)',
      'MEOW button (L, Y on the gamepad): wakes friends and distracts enemies',
      'Vases to knock down: they hit whoever is below and hold pressure plates down',
      'One power per world: catnip, yarn ball, feather, firefly and shadow',
      'Vases and powers in the editor too',
    ],
  },
  {
    version: '0.8.0',
    it: [
      'Mondo 5: le rovine d’ombra, 9 livelli nuovi con le passerelle d’ombra (ci sono in tutte le viste tranne una)',
      'Salta in testa ai nemici per metterli KO e rimbalzare (non sul riccio appallottolato!)',
      'Cinque livelli segreti nell’album, uno per mondo, che si aprono con le impronte d’oro',
      'Variante Difficile (24★): niente checkpoint, nemici più veloci',
      'Suggerimenti per ogni boss e un promemoria dei tasti davanti alle passerelle spente',
    ],
    en: [
      'World 5: the shadow ruins, 9 new levels with shadow bridges (there in every view but one)',
      'Jump on enemies to knock them out and bounce (not on a curled-up hedgehog!)',
      'Five secret levels in the album, one per world, opened with golden paw prints',
      'Hard variant (24★): no checkpoints, faster enemies',
      'Tips for every boss and a reminder of the keys by unlit bridges',
    ],
  },
  {
    version: '0.7.0',
    it: [
      'Mondo 4: il giardino delle lanterne, 9 livelli nuovi e il gufo',
      'Passerelle di luce: si accendono solo ruotando la vista dal lato giusto',
      'Scatole di cartone: entri in una, sbuchi dall’altra',
      'Vibrazione del gamepad su colpi, cadute, boss e raccolte; intensità 0-10 nelle Impostazioni',
    ],
    en: [
      'World 4: the lantern garden, 9 new levels and the owl',
      'Light bridges: they light up only when you turn the view to the right side',
      'Cardboard boxes: step into one, pop out of the other',
      'Gamepad rumble on hits, falls, the boss and pickups; strength 0-10 in Settings',
    ],
  },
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
