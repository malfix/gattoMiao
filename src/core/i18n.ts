/**
 * Translations (Italian, English). Pure: the current language is module state set at startup by
 * systems/settings.ts. Italian content of levels and breeds lives in their data; English versions
 * are in LEVELS_EN / BREEDS_EN below.
 */

export type Lang = 'it' | 'en';
export const LANGS: readonly Lang[] = ['it', 'en'];

let lang: Lang = 'it';
export const getLang = (): Lang => lang;
export function setLang(l: Lang): void {
  lang = l;
}

/** Saved choice if valid, else the browser language (Italian browsers → it, anything else → en). */
export function detectLang(stored: string | null | undefined, browser: string | undefined): Lang {
  if (stored === 'it' || stored === 'en') return stored;
  return browser?.toLowerCase().startsWith('it') ? 'it' : 'en';
}

const IT = {
  // menu
  'menu.newGame': 'Nuova partita',
  'menu.levels': 'Seleziona livello  ({done}/{total})',
  'menu.cat': 'Scegli il gatto  ({breed})',
  'menu.controls': 'Comandi (tastiera e gamepad)',
  'menu.language': 'Lingua: Italiano',
  'menu.editor': 'Editor livelli',
  'menu.move': 'muoviti',
  'menu.jump': 'salta (2× doppio salto)',
  'menu.dash': 'scatto',
  'menu.scratch': 'graffio',
  'menu.pause': 'pausa',
  'menu.audio': 'audio on/off',
  'menu.pad': 'Gamepad: stick, {jump} salto, {dash} scatto, {scratch} graffio, {pause} pausa',
  'menu.shortcuts': 'Menu: L livelli, G gatto, O / Y comandi, E editor',
  back: '‹ Indietro',
  // level select
  'levels.title': 'Seleziona livello',
  'levels.header': '  #   Livello       Pesci   Record    Stelle',
  'levels.fallbackName': 'Livello {n}',
  'levels.locked': 'bloccato',
  'levels.lockedMsg': 'Completa il livello precedente per sbloccarlo',
  'levels.goalFish': '★ tutti i {n} pesci',
  'levels.goalTime': '★ entro {time}',
  'levels.goalNoHit': '★ senza perdere vite',
  'levels.totalStars': 'Stelle totali: {n} / {total}',
  'levels.help': 'Su/giù: scegli   Invio / A: gioca   Esc / B: indietro',
  // cat select
  'cats.title': 'Scegli il gatto',
  'cats.help': 'Su/giù: scegli   Invio / A: conferma   Esc / B: indietro',
  // controls
  'controls.title': 'Comandi',
  'controls.keyboard': 'TASTIERA',
  'controls.slots': 'tasto 1     tasto 2',
  'controls.gamepad': 'GAMEPAD',
  'controls.noPad': 'nessun gamepad collegato',
  'controls.help': 'Su/giù: scegli   ←/→: tasto 1/2   Invio / A: cambia   Canc: svuota   Esc / B: indietro',
  'controls.resetKeys': 'Ripristina tastiera',
  'controls.resetPad': 'Ripristina gamepad',
  'controls.back': 'Indietro',
  'controls.bound': '{action} → {key}',
  'controls.cleared': '{action}: tasto {n} svuotato',
  'controls.keysReset': 'Tasti della tastiera predefiniti ripristinati',
  'controls.padReset': 'Tasti del gamepad predefiniti ripristinati',
  'controls.listenKey': 'Premi un tasto per «{action}» (tasto {n})  —  Esc annulla',
  'controls.listenPad': 'Premi un tasto del gamepad per «{action}»  —  Esc annulla',
  'controls.needPad': 'Collega un gamepad per cambiare i suoi tasti',
  'controls.noKey': 'Nessun tasto premuto',
  'controls.reserved': '{button} è riservato al movimento: scegli un altro tasto',
  'controls.cancelled': 'Annullato',
  'controls.notBindable': '{key} non si può assegnare',
  'controls.onlyKey': '{key} è l\'unico tasto di «{action}»',
  'controls.needOneKey': '«{action}» deve avere almeno un tasto',
  // actions
  'action.up': 'Su',
  'action.down': 'Giù',
  'action.left': 'Sinistra',
  'action.right': 'Destra',
  'action.jump': 'Salto',
  'action.dash': 'Scatto',
  'action.scratch': 'Graffio',
  'action.pause': 'Pausa',
  // key and button names
  'key.Space': 'Spazio',
  'key.Enter': 'Invio',
  'key.ShiftLeft': 'Shift sx',
  'key.ShiftRight': 'Shift dx',
  'key.ControlLeft': 'Ctrl sx',
  'key.ControlRight': 'Ctrl dx',
  'key.AltLeft': 'Alt sx',
  'key.AltRight': 'Alt dx',
  'key.CapsLock': 'Bloc Maiusc',
  'pad.up': 'D-pad su',
  'pad.down': 'D-pad giù',
  'pad.left': 'D-pad sx',
  'pad.right': 'D-pad dx',
  'pad.button': 'Tasto {n}',
  // HUD / pause
  'pause.title': 'Pausa',
  'pause.resume': 'Riprendi',
  'pause.restart': 'Ricomincia livello',
  'pause.quit': 'Esci al menu principale',
  'pause.editor': 'Torna all’editor',
  'pause.help': 'Su/giù + Invio / A: scegli    {keys}: riprendi\nUscendo si perde l\'avanzamento del livello in corso',
  'audio.off': 'Audio disattivato',
  'audio.on': 'Audio attivato',
  // in game
  'game.exitOpen': 'La cuccia è aperta!',
  'game.checkpoint': 'Checkpoint!',
  'game.needFish.one': 'Serve ancora {n} pesce',
  'game.needFish.other': 'Servono ancora {n} pesci',
  'game.hurt': 'Miao!',
  'game.lever': 'Clac! Qualcosa si è mosso…',
  'game.complete': 'Livello completato!  {stars}',
  'game.par': ' (obiettivo {time})',
  'game.summary': '{time}{par}   pesci {fish}/{total}   colpi {hits}',
  'game.record': 'Nuovo record ({what})!  {summary}',
  'game.recordTime': 'tempo',
  'game.recordFish': 'pesci',
  'game.recordNoHit': 'senza danni',
  // end screens
  'end.gameOver': 'Game Over',
  'end.gameOverPrompt': 'Invio: ricomincia   Esc: menu',
  'end.gameOverText': 'Il gatto ha finito le sue 7 vite.',
  'end.win': 'Hai vinto!',
  'end.winPrompt': 'Premi Invio per tornare al menu',
  'end.winText': 'Il gatto è a casa, nella sua cuccia.',
  'end.winStats': 'Pesci raccolti: {fish}   Vite rimaste: {lives}',
  'end.menu': '[ Menu ]',
  // touch
  'touch.jump': 'SALTO',
  'touch.dash': 'SCATTO',
  'touch.scratch': 'GRAFFIO',
  'touch.hint.move': 'la levetta a sinistra',
  'touch.hint.stick': 'la levetta',
  'touch.hint.jump': 'il pulsante SALTO',
  'touch.hint.dash': 'il pulsante SCATTO',
  'touch.hint.scratch': 'il pulsante GRAFFIO',
  'touch.hint.pause': 'il pulsante ❚❚',
  rotate: '↻ Ruota il telefono in orizzontale per giocare',
} as const;

export type MsgKey = keyof typeof IT;

const EN: Record<MsgKey, string> = {
  'menu.newGame': 'New game',
  'menu.levels': 'Select level  ({done}/{total})',
  'menu.cat': 'Choose your cat  ({breed})',
  'menu.controls': 'Controls (keyboard and gamepad)',
  'menu.language': 'Language: English',
  'menu.editor': 'Level editor',
  'menu.move': 'move',
  'menu.jump': 'jump (2× double jump)',
  'menu.dash': 'dash',
  'menu.scratch': 'scratch',
  'menu.pause': 'pause',
  'menu.audio': 'audio on/off',
  'menu.pad': 'Gamepad: stick, {jump} jump, {dash} dash, {scratch} scratch, {pause} pause',
  'menu.shortcuts': 'Menu: L levels, G cat, O / Y controls, E editor',
  back: '‹ Back',
  'levels.title': 'Select level',
  'levels.header': '  #   Level         Fish    Best      Stars',
  'levels.fallbackName': 'Level {n}',
  'levels.locked': 'locked',
  'levels.lockedMsg': 'Finish the previous level to unlock it',
  'levels.goalFish': '★ all {n} fish',
  'levels.goalTime': '★ within {time}',
  'levels.goalNoHit': '★ no lives lost',
  'levels.totalStars': 'Total stars: {n} / {total}',
  'levels.help': 'Up/down: choose   Enter / A: play   Esc / B: back',
  'cats.title': 'Choose your cat',
  'cats.help': 'Up/down: choose   Enter / A: confirm   Esc / B: back',
  'controls.title': 'Controls',
  'controls.keyboard': 'KEYBOARD',
  'controls.slots': 'key 1       key 2',
  'controls.gamepad': 'GAMEPAD',
  'controls.noPad': 'no gamepad connected',
  'controls.help': 'Up/down: choose   ←/→: key 1/2   Enter / A: change   Del: clear   Esc / B: back',
  'controls.resetKeys': 'Reset keyboard',
  'controls.resetPad': 'Reset gamepad',
  'controls.back': 'Back',
  'controls.bound': '{action} → {key}',
  'controls.cleared': '{action}: key {n} cleared',
  'controls.keysReset': 'Default keyboard keys restored',
  'controls.padReset': 'Default gamepad buttons restored',
  'controls.listenKey': 'Press a key for “{action}” (key {n})  —  Esc cancels',
  'controls.listenPad': 'Press a gamepad button for “{action}”  —  Esc cancels',
  'controls.needPad': 'Connect a gamepad to change its buttons',
  'controls.noKey': 'No key pressed',
  'controls.reserved': '{button} is reserved for movement: pick another button',
  'controls.cancelled': 'Cancelled',
  'controls.notBindable': '{key} cannot be assigned',
  'controls.onlyKey': '{key} is the only key for “{action}”',
  'controls.needOneKey': '“{action}” needs at least one key',
  'action.up': 'Up',
  'action.down': 'Down',
  'action.left': 'Left',
  'action.right': 'Right',
  'action.jump': 'Jump',
  'action.dash': 'Dash',
  'action.scratch': 'Scratch',
  'action.pause': 'Pause',
  'key.Space': 'Space',
  'key.Enter': 'Enter',
  'key.ShiftLeft': 'Left Shift',
  'key.ShiftRight': 'Right Shift',
  'key.ControlLeft': 'Left Ctrl',
  'key.ControlRight': 'Right Ctrl',
  'key.AltLeft': 'Left Alt',
  'key.AltRight': 'Right Alt',
  'key.CapsLock': 'Caps Lock',
  'pad.up': 'D-pad up',
  'pad.down': 'D-pad down',
  'pad.left': 'D-pad left',
  'pad.right': 'D-pad right',
  'pad.button': 'Button {n}',
  'pause.title': 'Paused',
  'pause.resume': 'Resume',
  'pause.restart': 'Restart level',
  'pause.quit': 'Quit to main menu',
  'pause.editor': 'Back to the editor',
  'pause.help': 'Up/down + Enter / A: choose    {keys}: resume\nQuitting loses your progress in this level',
  'audio.off': 'Audio off',
  'audio.on': 'Audio on',
  'game.exitOpen': 'The cat bed is open!',
  'game.checkpoint': 'Checkpoint!',
  'game.needFish.one': 'You need {n} more fish',
  'game.needFish.other': 'You need {n} more fish',
  'game.hurt': 'Meow!',
  'game.lever': 'Clack! Something moved…',
  'game.complete': 'Level complete!  {stars}',
  'game.par': ' (target {time})',
  'game.summary': '{time}{par}   fish {fish}/{total}   hits {hits}',
  'game.record': 'New record ({what})!  {summary}',
  'game.recordTime': 'time',
  'game.recordFish': 'fish',
  'game.recordNoHit': 'no damage',
  'end.gameOver': 'Game Over',
  'end.gameOverPrompt': 'Enter: try again   Esc: menu',
  'end.gameOverText': 'The cat has used up all 7 lives.',
  'end.win': 'You win!',
  'end.winPrompt': 'Press Enter to go back to the menu',
  'end.winText': 'The cat is home, curled up in its bed.',
  'end.winStats': 'Fish collected: {fish}   Lives left: {lives}',
  'end.menu': '[ Menu ]',
  'touch.jump': 'JUMP',
  'touch.dash': 'DASH',
  'touch.scratch': 'SCRATCH',
  'touch.hint.move': 'the stick on the left',
  'touch.hint.stick': 'the stick',
  'touch.hint.jump': 'the JUMP button',
  'touch.hint.dash': 'the DASH button',
  'touch.hint.scratch': 'the SCRATCH button',
  'touch.hint.pause': 'the ❚❚ button',
  rotate: '↻ Turn your phone sideways to play',
};

export const DICTIONARIES: Record<Lang, Record<MsgKey, string>> = { it: IT, en: EN };

/** Translated text, with {name} placeholders filled from `params` (unknown ones are left as is). */
export function t(key: MsgKey, params?: Record<string, string | number>): string {
  return DICTIONARIES[lang][key].replace(/\{(\w+)\}/g, (m, k: string) => (params && params[k] !== undefined ? String(params[k]) : m));
}

/** Singular/plural pick for `${base}.one` / `${base}.other`, with {n}. */
export function tn(base: 'game.needFish', n: number): string {
  return t(`${base}.${n === 1 ? 'one' : 'other'}`, { n });
}

/** English level names and hints, by level key (Italian ones are in the level files). */
export const LEVELS_EN: Record<string, { name: string; hints: string[] }> = {
  level1: {
    name: 'The meadow',
    hints: ['{move}: move', '{jump}: jump — press again in the air to double jump', '{scratch}: scratch the crate!', 'Collect 3 fish to open the cat bed'],
  },
  level2: {
    name: 'The rocks',
    hints: ['Climb the rocks, then the mossy cliff', 'The water is too wide for a double jump...', 'Jump, double jump, then {dash} to dash!', '{scratch}: scratch hedgehogs and crabs'],
  },
  level3: { name: 'The stream', hints: ['Rafts carry you: wait for them!', 'Watch out for brambles, thistles and mud'] },
  level4: {
    name: 'The clearing',
    hints: ['Mushrooms are bouncy: jump on them!', 'Hold {jump} on the mushroom, then double jump: you reach the top of the cliff'],
  },
  level5: { name: 'The old planks', hints: ["The old planks creak: don't stop!", 'They give way half a second after you step on them, then come back'] },
  level6: { name: 'The mill', hints: ['{scratch}: scratch the lever!', 'Levers raise bridges and lower palisades'] },
  level7: { name: 'The windy pass', hints: ['The wind blows in gusts: the leaves warn you', 'Cross in the lull, or brace against the wind'] },
  level8: { name: 'The frozen pond', hints: ['Ice is slippery: brake early!', 'In the mud you are slow: the crab is not'] },
};

/** English breed names and blurbs, by breed id (Italian ones are in core/breeds.ts). */
export const BREEDS_EN: Record<string, { name: string; blurb: string }> = {
  rosso: { name: 'Ginger tabby', blurb: 'The classic house cat: orange, striped, always hungry.' },
  nero: { name: 'Black cat', blurb: 'Elegant and silent. Brings good luck (less so to fish).' },
  siamese: { name: 'Siamese', blurb: 'Blue eyes, dark mask and many opinions.' },
  tuxedo: { name: 'Tuxedo', blurb: 'Always in black tie, ready for a tuna gala dinner.' },
  calico: { name: 'Calico', blurb: 'Three colours: white, orange and black. Every patch is unique.' },
  certosino: { name: 'Chartreux', blurb: 'Blue-grey, round and placid. Copper eyes.' },
  mainecoon: { name: 'Maine Coon', blurb: 'Gentle giant: tufted ears and a squirrel tail.' },
  scottish: { name: 'Scottish Fold', blurb: 'Folded ears, owl face, surprised look.' },
};

/** Level name in the current language (Italian from the level file). */
export const levelName = (key: string, itName: string): string => (lang === 'en' ? (LEVELS_EN[key]?.name ?? itName) : itName);
/** Level hints in the current language (Italian from the level file). */
export const levelHints = (key: string, itHints: string[]): string[] => (lang === 'en' ? (LEVELS_EN[key]?.hints ?? itHints) : itHints);
export const breedName = (b: { id: string; name: string }): string => (lang === 'en' ? (BREEDS_EN[b.id]?.name ?? b.name) : b.name);
export const breedBlurb = (b: { id: string; blurb: string }): string => (lang === 'en' ? (BREEDS_EN[b.id]?.blurb ?? b.blurb) : b.blurb);
