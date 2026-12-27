# gattoMiao

Platform 3D in vista isometrica (Phaser 3 + TypeScript), 45 livelli in cinque mondi più varianti e livelli segreti, editor e livelli condivisi. Un gatto attraversa isole di prato, rocce e sentieri circondate dall'acqua, raccoglie pesci, evita granchi, ricci, rane e trappole, attraversa assi che crollano, leve, vento, ghiaccio e fango, passerelle di luce che si accendono ruotando la vista, passerelle d'ombra che fanno il contrario, scatole di cartone che teletrasportano, e torna alla sua cuccia. Specifica completa: [SPEC.md](SPEC.md).

**▶ Gioca online: https://malfix.github.io/gattoMiao/**

Ogni push su `main` ripubblica il gioco su GitHub Pages (`.github/workflows/deploy.yml`: test unitari, build, deploy).

## Lingue

Italiano e inglese: al primo avvio segue la lingua del browser, poi si cambia dal menu (**Lingua / Language**, salvata in `localStorage`, chiave `gattoMiao.lang`). I testi sono in `src/core/i18n.ts`; i nomi e i suggerimenti dei livelli in italiano stanno nei file dei livelli, quelli inglesi in `LEVELS_EN`. `npm test` controlla che le due lingue abbiano le stesse chiavi e gli stessi segnaposto.

## Telefono, tablet, offline

- **Touch**: su telefoni e tablet compaiono una levetta (metà sinistra dello schermo) e i pulsanti SALTO, SCATTO, GRAFFIO e ❚❚. Si gioca in orizzontale.
- **Installabile**: dal browser «Aggiungi a schermata Home» / «Installa app». Dopo la prima visita il gioco funziona anche **offline** (service worker generato a ogni build da `tools/serviceWorker.ts`, che mette in cache l'intera build; gli aggiornamenti arrivano al primo avvio online).
- Icone: `public/icons/icon.svg`; dopo averla modificata `node tools/build-icons.mjs` rigenera i PNG.

### Sensazione di gioco

Il gatto **salta in testa ai nemici** (rimbalzo; non sul riccio appallottolato) e si **aggrappa ai bordi** mancati di poco; in aria un rombo sul bordo davanti dice se ci arrivi ancora (verde) o no (rosso). La camera anticipa la direzione di corsa.

### Miao, vasi, poteri e la festa della luna

- **Miao** (L, Y sul gamepad, pulsante MIAO; si può cambiare nei Comandi): si sente fino a 5 celle. Sveglia i gatti che dormono;
  granchi e gatti rivali vengono a vedere senza badare a te, i ricci si appallottolano, le rane restano ferme.
- **Vasi**: una zampata (o uno scatto) li sposta di una cella. Giù da un bordo si rompono e colpiscono i nemici lì sotto; su una
  pedana la tengono premuta. Tornano sempre al loro posto.
- **Un potere per mondo**: erba gatta (mostra impronte e campanellino), gomitolo (un ponte di lana), piuma (salto tenuto = planata),
  lucciola (tutte le passerelle, da ogni vista), ombra (i nemici non ti vedono).
- **Dieci gatti da incontrare**, due per mondo: ognuno chiede un favore, poi viene alla **festa della luna** (menu → Altro…;
  `gattoMiao.friends`). Nelle varianti non ci sono.

Niente di tutto questo serve per finire un livello. Cosa sta dove è in `tools/life.mjs` (gli script `build-*` lo uniscono alle mappe); le
regole sono in `src/core/{meow,vases,powers,friends}.ts`, la scena in `src/scenes/game/life.ts`, i disegni in `src/render/lifeArt.ts`
(uno solo per tutti gli stili).

### Impostazioni e accessibilità

Menu → **Impostazioni** (I): volume della musica e degli effetti (0-10), **modalità assistita** (vite infinite e salti più permissivi), scosse e lampi dello schermo on/off, **vibrazione** 0-10 (gamepad e telefono, con un esempio a ogni cambio), testo grande in gioco, fantasma del record on/off, statistiche anonime on/off. Tutto salvato nel browser. **Esporta / Importa salvataggio** sposta la partita su un altro dispositivo con un codice da copiare e incollare.

### Stile grafico

Quattro stili: **Classico**, **Cartone animato** (contorni a inchiostro, colori pieni), **Pastello** (tinte tenui, senza
contorni, ombre sfumate) e **Fumetto** (inchiostro nero, pochi colori, ombre a retino). Si sceglie al primo avvio, poi da
menu → Altro… → **Stile grafico** (`gattoMiao.style`; cambiarlo ricarica la pagina). Cambia solo il disegno: livelli,
fisica e salvataggi sono gli stessi. Cartone, pastello e fumetto condividono i disegni in `src/render/cartoon/`: li
distingue solo il tema (`theme.ts`: palette, contorno, tipo d'ombra). Il fumetto ha anche riquadri del punteggio, balloon e il
font Bangers (`public/fonts/`, licenza OFL). Una novità grafica va quindi disegnata due volte:
classica e «disegnata». Le anteprime della schermata di scelta sono in `public/style/`.

### Campanellini, fantasma, statistiche

- Ogni livello nasconde un **campanellino d'oro**: conta solo se finisci il livello dopo averlo preso. I campanellini sbloccano 4 razze extra (2, 4, 6 e 8 campanellini) e si vedono in Seleziona livello (🔔).
- **Fantasma**: nei livelli già finiti una sagoma azzurra ripercorre la tua corsa più veloce (salvata nel browser, `gattoMiao.ghost.<livello>`).
- **Statistiche** (menu, T): completamento, stelle, campanellini, tempo di gioco, pesci, nemici, salti, vite perse… (`gattoMiao.stats`).

## Statistiche e privacy

Per sapere quanti giocano, il gioco conta in modo anonimo gli avvii e i livelli giocati con
[GoatCounter](https://www.goatcounter.com) (pannello: `gattomiao.goatcounter.com`). Non carica script esterni
e non usa cookie: chiama direttamente l'endpoint `/count` con il percorso (es. `level/level3/clear`),
la dimensione dello schermo e, all'avvio, la versione e se gira come app installata. Una volta per avvio, dopo
~25 s di gioco, manda anche la fascia di FPS mediana e la qualità grafica (`perf/fps-30/high`), per sapere su
quali dispositivi il gioco fatica. Se il gioco va a scatti in qualità alta, una volta per dispositivo un
suggerimento propone *Impostazioni → Qualità bassa* (`src/core/perf.ts`, `src/systems/perfMonitor.ts`). GoatCounter
distingue i visitatori con un hash di IP e browser che cambia ogni giorno, senza conservare dati personali.

Non parte niente se il giocatore spegne *Impostazioni → Statistiche anonime*, con Do Not Track attivo,
in locale, con `?debug` o nei test automatici. Il codice del sito è `GOATCOUNTER_CODE` in `src/config.ts`
(vuoto = statistiche spente); la logica sta in `src/systems/analytics.ts`.

## Editor di livelli

Dal menu **Editor livelli** (E), oppure `?editor` nell'indirizzo. Griglia vista dall'alto: dipingi altezze (0 = acqua, tasti 0-9) e materiali, piazza partenza, cuccia, pesci, cassette, checkpoint, rovi, fango, funghi, assi vecchie, nemici e zattere (clic sulle tappe, Invio per chiudere il percorso), leve (poi clic su acqua = ponte, su terra = palizzata) e aree di vento (trascina). Il pannello a destra verifica il livello mentre lo disegni (errori, cuccia e pesci raggiungibili, checkpoint senza blocchi) e suggerisce il tempo obiettivo. **▶ Prova** lo apre nel gioco (`?play=custom`); dalla pausa o a fine livello si torna all'editor. Il livello in lavorazione resta salvato nel browser; **Scarica JSON** produce un file pronto per `public/levels/` (da aggiungere a `LEVELS` in `src/config.ts`). Annulla/Ripeti: Ctrl+Z / Ctrl+Shift+Z.

### Sfida del giorno, impronte e album

- **Sfida del giorno** (menu, D): ogni giorno un livello nuovo generato dalla data, uguale per tutti, con record, medaglie (🥇🥈🥉) e serie di giorni di fila; si rigiocano anche le sfide delle ultime due settimane.
- **Sfida un amico**: dalla mappa, C copia un link che porta il fantasma della tua corsa migliore; chi lo apre corre contro di te.
- **Impronte d'oro**: tre nascoste in ogni livello, lontano dai sentieri. Riempiono l'**album** (menu, B): una scheda per razza ogni 4 impronte, e un diploma per tutte le 135.

### Livelli segreti

Cinque livelli segreti, uno per mondo, si aprono nell'**album** con le impronte d'oro (15, 40, 65, 90, 115):
scegli la carta 🗝️ e premi Invio. Sono pieni di pesci, senza campanellino né impronte, e alla fine si torna
all'album. Si generano con `node tools/build-secrets.mjs` (`SECRET_LEVELS` in `src/config.ts`).

### Livelli condivisi

Nell'editor **🔗 Condividi link** produce un link (`…/gattoMiao/#lvl=g1.…`): il livello è compresso dentro il link stesso, niente server. Chi lo apre lo gioca subito e lo ritrova in **Livelli condivisi** (menu, C), con il suo record; da lì può ricopiare il link (C), incollarne uno nuovo (P), aprirlo nell'editor (E) o eliminarlo (Canc).

## Avvio

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # build di produzione in dist/
npm test             # test unitari (vitest)
npm run test:e2e     # test end-to-end (Playwright)
npm run test:visual  # confronto screenshot dei livelli (solo in locale, macOS)
```

## Controlli

| Azione | Tastiera | Gamepad |
|---|---|---|
| Muovi | WASD / frecce | stick sinistro / d-pad |
| Salta (di nuovo in aria = doppio salto; tieni premuto per saltare più in alto) | Spazio | A |
| Scatto | K / Shift | B |
| Graffio | J | X |
| Ruota la vista di 90° (⟲ / ⟳; touch: pulsanti sotto ❚❚) | Q / E | LB / RB |
| Pausa | Esc | Start (Menu) |
| Audio on/off (effetti e musica) | M | — |
| Continua / scheda scelta (dal menu) | Invio, frecce | A, d-pad |
| Altro… (dal menu) | X | — |
| Sfida del giorno (dal menu) | D | — |
| Lingua / audio (dal menu) | F / M | — |
| Mappa del mondo (dal menu) | P | — |
| Elenco dei livelli (dal menu) | L | — |
| Livelli condivisi (dal menu) | C | — |
| Scegli il gatto (dal menu) | G | — |
| Comandi: rimappa tastiera e gamepad (dal menu) | O | Y |
| Impostazioni: volumi, accessibilità (dal menu) | I | — |
| Statistiche (dal menu) | T | — |
| Editor di livelli (dal menu) | E | — |

I tasti del gamepad sono rimappabili dalla schermata **Opzioni** (menu → O / Y): scegli l'azione, premi A o Invio, poi il nuovo tasto.
La configurazione è salvata nel browser (`localStorage`, chiave `gattoMiao.padBindings`). Il d-pad resta riservato al movimento;
nella schermata opzioni A conferma e B torna indietro sempre, qualunque sia la mappatura.

### Razza del gatto

Dal menu **Scegli il gatto** (G): 8 razze (rosso tigrato, nero, siamese, tuxedo, calico, certosino, Maine Coon,
Scottish Fold). Cambia solo l'aspetto, non le abilità. Con ←/→ scegli un **accessorio** (collare, fiore, fiocco, bandana, cilindro, corona: si sbloccano con stelle e campanellini), con N dai un **nome** al gatto. Salvata in `localStorage`, chiave `gattoMiao.breed`.
Le razze sono dati in `src/core/breeds.ts` (colori, mantello, orecchie, coda, pelo lungo, taglia): per aggiungerne
una basta una voce lì; `src/render/catArt.ts` disegna da codice ogni posa (idle, corsa, salto, caduta, scatto, graffio).

### Mappa e varianti

**Seleziona livello** apre la **mappa** del mondo: un'isola per livello, il nono è il faro col gabbiano. Con ↑/↓ scegli una **variante** dei livelli già finiti, sbloccata dalle stelle: Notte (6★), Specchio (12★), Cronometro (18★), Difficile (24★: niente checkpoint, nemici, zattere e funghi mobili 1,5× più veloci). L dalla mappa o dal menu apre l'elenco classico.

### Progressi

Completare un livello sblocca il successivo e salva i record (più pesci, miglior tempo, senza danni) nel browser.
Ogni livello ha 3 stelle: tutti i pesci, tempo entro l'obiettivo (`par`), nessuna vita persa; si vedono in Seleziona livello.
I record sono salvati
(`localStorage`, chiave `gattoMiao.progress`). Da **Seleziona livello** si riparte da qualsiasi livello sbloccato con 7 vite;
il Game Over riporta al livello da cui è partita la partita. Per azzerare i progressi: `localStorage.removeItem('gattoMiao.progress')`
nella console del browser.

## Test

```bash
npm run typecheck
npm test             # Vitest: fisica, gatto, regole, livelli (completabilità), capacità di salto
npm run test:e2e     # Playwright: avvia la build e gioca nel browser (input da tastiera reale)
```

Primo avvio dei test e2e: `npx playwright install chromium`.

## Debug

- `?debug=1` salta il menu, espone `window.__game` e `window.__gatto` (`cat()`, `teleport(x, y, z)`, `scene`).
- `?debug=1&level=level3` parte da un livello. `?debug=1&menu` mostra comunque il menu.

## Livelli

I livelli sono JSON in `public/levels/` (formato in SPEC.md); la mappa è `heights[y][x]`, `0` = acqua (caduta).
`tools/build-levels.mjs` li genera da mappe ASCII più leggibili: modifica lì e lancia `npm run levels`
(sovrascrive i JSON). `npm test` controlla per ogni livello: uscita e pesci raggiungibili, nessun blocco
dai checkpoint, nemici su terreno piatto, funghi elastici (fino a +4), piattaforme che non attraversano il terreno.

## Struttura

```
src/
  core/       logica pura, senza Phaser (testabile): proiezione iso, AABB 3D, collisioni,
              fisica, controller del gatto, pattuglie, regole, ordinamento di profondità
  level/      schema e validazione dei livelli
  entities/   oggetti di gioco (logica + sprite): gatto, cassette, pesci, nemici, zattere...
  render/     grafica disegnata da codice su Canvas 2D (outdoorArt, catArt), atlante texture, terreno e acqua, effetti
  systems/    input (tastiera + gamepad), audio sintetizzato (Web Audio): effetti e musica
  scenes/     Boot, Menu, Game, Hud, Win, GameOver
tests/unit/   Vitest      tests/e2e/   Playwright      tools/   editor livelli
```

## Licenza

[MIT](LICENSE) © 2026 Emanuele M.
