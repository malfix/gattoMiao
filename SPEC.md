# gattoMiao — SPEC

## Concept
Platform 3D in vista isometrica. Gatto attraversa livelli all'aperto a più altezze (prato, sentieri, rocce, assi di legno) circondati dall'acqua, raccoglie pesci, evita nemici e trappole, raggiunge la cuccia (uscita).

## Mondo
- Griglia iso 2:1, tile 64×32 px, altezza blocco 32 px.
- Mondo 3D logico `(x, y, z)` in unità tile (float). Terreno = heightmap: ogni cella è una colonna piena da 0 a `h`; `h = 0` = acqua (caduta).
- Camera ad angolo fisso, segue il gatto con smoothing, limitata ai bordi del livello. Nessuna rotazione.
- Ombra blob sotto il gatto proiettata sulla superficie sottostante (indispensabile per giudicare i salti in iso).

## Controlli (tastiera + gamepad)
| Azione | Tastiera | Gamepad |
|---|---|---|
| Muovi (8 dir, relative allo schermo) | WASD / frecce | stick sx / d-pad |
| Salto / doppio salto | Spazio | A |
| Graffio | J | X |
| Dash | K / Shift | B / RB |
| Pausa | Esc | Start |
| Audio on/off | M | — |
| Opzioni (dal menu) | O | Y |

"Su" = verso l'alto dello schermo (diagonale nel mondo). Movimento libero con fisica, accelerazione/attrito.

## Abilità del gatto
- **Salto** ad altezza variabile (rilascio anticipato = salto più basso) + **doppio salto** in aria. Coyote time ~100 ms, jump buffer ~100 ms.
- **Dash**: scatto orizzontale nella direzione corrente, anche in aria (1 per salto), cooldown ~0.6 s, gravità sospesa durante il dash.
- **Graffio**: hitbox breve davanti al gatto; uccide i nemici base (1 colpo) e rompe oggetti rompibili.

## Obiettivo livello
- Pesci collezionabili sparsi. L'uscita (cuccia) si sblocca raccolti `requires` pesci (≤ totale; extra = bonus).
- Checkpoint (ciotola) attivati al passaggio.

## Vite e morte
- **7 vite** per partita. Ogni colpo (nemico, trappola) o caduta in acqua = −1 vita + respawn all'ultimo checkpoint, con breve invulnerabilità.
- 0 vite = Game Over → riparte dal livello da cui è iniziata la partita (livello 1 con "Nuova partita").

## Pericoli
- **Nemici mobili**: granchio, riccio o rana (`type`) su un percorso (lista waypoint). Contatto = −1 vita. Muoiono con un graffio. Comportamenti (`core/enemyAI.ts`, funzioni pure):
  - **granchio**: se il gatto è entro 2,6 caselle sulla sua stessa quota lo nota («!», 0,35 s) e lo insegue a 1,7× la velocità (max 3,4), senza mai lasciare le celle alla quota del percorso né allontanarsi oltre 1,5 caselle dal suo riquadro; perso il gatto (oltre 4 caselle o su un'altra quota) torna al punto da cui era partito.
  - **riccio**: cammina 2,6 s, trema 0,45 s, si appallottola per 1,6 s. Appallottolato il graffio rimbalza («tink»): va saltato o aspettato.
  - **rana**: avanza a balzi di 1 casella (0,42 s, alta 0,75: il gatto, alto 0,6, ci passa sotto) con 0,55 s di sosta.
  Nei file vecchi `"roomba"` vale come granchio.
- **Trappole statiche**: `spikes` (danno; rovi su terreno erboso, cardi su pietra e sabbia), `water` (danno; disegnata come pozza di fango).
- **Piattaforme mobili**: si muovono tra waypoint, trasportano il gatto.
- **Rompibili**: cassette di legno, graffio le rompe; possono contenere pesci o liberare un passaggio.
- **Funghi elastici** (`cushions`): atterrarci (o camminarci sopra) rilancia il gatto in alto: ~2,4 caselle, ~4,5 tenendo premuto il salto. Il rimbalzo restituisce doppio salto e scatto in aria. Regola livelli: dal fungo si sale fino a +4 su una cella distante al massimo 1 casella di vuoto (rimbalzo tenuto + doppio salto; verificato in `cushion.test.ts`).

## Contenuti MVP
- Menu principale (Nuova partita / Seleziona livello / Opzioni) → Livello 1 → 2 → 3 → schermata vittoria. Game over schermata (Invio ricomincia, Esc menu).
- L1 tutorial (movimento, salto, pesci, uscita); L2 dash + rompibili + nemici; L3 piattaforme mobili + trappole + tutto insieme.
- HUD: vite, pesci raccolti / richiesti, tempo.
- Grafica disegnata da codice su Canvas 2D (vedi "Ambientazione esterna" sotto).
- SFX generati via Web Audio (salto, miao al danno, graffio, pickup, dash, porta aperta, boing dei funghi).
- Musica procedurale (`core/music.ts`): un tema per i menu e uno per livello (tonalità, scala, giro di accordi, tempo), composto in un loop deterministico di basso, arpeggio, melodia e percussioni; suonato da `AudioSystem` con scheduler a lookahead. Parte al primo input (regole autoplay), si abbassa in pausa, si ferma nelle schermate finali, M silenzia tutto.

## Formato livelli (JSON nostro; convertitore Tiled in futuro)
```json
{
  "name": "prato-1",
  "heights": [[1,1,1,1],[1,2,2,1],[1,2,2,1],[1,1,1,0]],
  "tiles":   null,
  "spawn":   { "x": 0, "y": 0 },
  "exit":    { "x": 3, "y": 0, "requires": 3 },
  "fish":    [{ "x": 1, "y": 1 }],
  "checkpoints": [{ "x": 2, "y": 3 }],
  "breakables":  [{ "x": 3, "y": 1, "contains": "fish" }],
  "hazards":     [{ "type": "spikes", "x": 0, "y": 2 }],
  "enemies":     [{ "type": "granchio", "path": [[0,3],[2,3]], "speed": 1.5 }],
  "platforms":   [{ "w": 1, "d": 1, "z": 2, "path": [[0,1],[0,3]], "speed": 1 }],
  "cushions":    [{ "x": 2, "y": 2 }],
  "hints":       ["Spazio: salta"],
  "par":         60
}
```
`z` delle entità omesso = sopra la superficie della cella. `tiles` opzionale = matrice tipo materiale per colore/stile.

## Fuori scope MVP
Rotazione camera, mobile/touch, arrampicata, salto sulla testa dei nemici, editor Tiled.

## Decisioni emerse durante lo sviluppo
- **Facing**: segue la velocità quando il gatto si muove (un tasto rilasciato un frame prima dell'altro non lo fa girare), l'input quando è fermo.
- **Scatto**: a fine scatto la velocità torna a quella di corsa (niente scivolata); saltare durante lo scatto lo interrompe mantenendo lo slancio. Durante lo scatto a terra il gatto resta "a terra" (salto pieno disponibile).
- **Piattaforme e nemici** sostano ai capolinea (piattaforme 1 s, nemici 0.4 s). Le piattaforme vanno progettate **a filo** con il terreno dove attraccano: il gatto (alto 0.6) passa sotto una piattaforma sospesa a +1.
- **Checkpoint prima dei salti senza ritorno**: morire riporta all'ultimo checkpoint, quindi un checkpoint oltre un salto a senso unico può bloccare il livello.
- **Rimappatura gamepad**: schermata Opzioni; ogni azione (salto, scatto, graffio, pausa) ha ≥ 1 tasto e un tasto appartiene a una sola azione (assegnarlo a un'altra lo sposta; se un'azione resta senza tasti eredita quelli precedenti). D-pad non assegnabile. Navigazione del menu opzioni con tasti fissi (A/B/d-pad) per poter sempre annullare una mappatura sbagliata. Salvata in `localStorage`; dati non validi → predefiniti.
- **Progressi salvati** (`localStorage`): solo livelli completati, con miglior numero di pesci e miglior tempo, tenuti separati (un record può migliorare senza l'altro). Livello N sbloccato se N−1 è completato. Il tempo conta solo il gioco attivo (pausa e animazione d'uscita escluse). Nessun salvataggio a metà livello.
- **Rimappatura tastiera** (schermata Comandi, insieme al gamepad): 8 azioni (4 direzioni, salto, scatto, graffio, pausa) con 2 tasti ciascuna, salvate per codice fisico (`KeyboardEvent.code`, funziona con qualsiasi layout) in `localStorage` (`gattoMiao.keyBindings`). Un tasto già usato altrove viene scambiato; rifiutato se un'azione resterebbe senza tasti. Canc svuota uno slot. M (audio), Tab, Meta, F5/F11/F12 non assegnabili; Esc annulla l'ascolto, quindi resta solo come tasto pausa predefinito. I suggerimenti dei livelli usano segnaposto (`{jump}`, `{move}`…) riempiti con i tasti del giocatore.
- **Menu di pausa**: Riprendi / Ricomincia livello (stesse vite, tempo azzerato) / Esci al menu principale (si perde l'avanzamento del livello). Un gioco nel browser non può chiudere la propria scheda, quindi "uscire" porta al menu.
- **Navigazione menu** con tasti fissi (frecce/WASD, Invio/Spazio, Esc; d-pad/stick, A/Start, B) indipendenti dalla rimappatura.
- **Suggerimenti** (`hints`) per livello, mostrati in sequenza all'avvio.
- **Regole di design dei salti** (vuoto massimo, in celle, lungo un asse; misurate in simulazione):

  | dislivello | salto | doppio | doppio + scatto (max) | regola livelli |
  |---|---|---|---|---|
  | −1 o meno | 3 | 5 | 8 | 6 |
  | 0 | 2 | 5 | 8 | 6 |
  | +1 | 2 | 4 | 7 | 4 |
  | +2 | — | 4 | 6 | 2 |

  Un vuoto di 6 celle con 2 di discesa richiede lo scatto (usato in Le rocce). `npm test` verifica che ogni livello sia completabile con queste regole.

- **8 direzioni**: il gatto mostra la direzione in cui guarda (proiettata sullo schermo e arrotondata a 8 direzioni, `viewFor` in `core/catPose.ts`): 5 viste disegnate (profilo, 3/4 fronte, fronte, 3/4 dietro, dietro) + 3 specchiate. Ogni vista ha tutte le pose; texture generate solo per la razza in uso.
- **Razze del gatto**: solo estetiche (stessa hitbox e abilità per tutte). Disegnate da codice per razza × posa, a risoluzione doppia (sprite in scala 0.5) con contorno scuro per staccare dal fondo. Posa scelta da una funzione pura (`core/catPose.ts`): graffio > scatto > aria (salto/caduta) > corsa (frame legati alla distanza percorsa, non al tempo) > fermo (idle + battito di ciglia).
- **Game feel**: polvere all'atterraggio (proporzionale alla velocità di caduta) e allo stacco, anello sul doppio salto, squash all'atterraggio, scintille su pesci/checkpoint/nemici, hit-stop di 70 ms quando si elimina un nemico, scossa della camera su danno/rottura. L'hit-stop congela la simulazione, non il rendering.
- **Leggibilità iso**: bordo chiaro sui lati delle colonne che danno su un dislivello, ombra morbida ai piedi delle pareti più alte; in aria (≥ 0,35 sopra la superficie) casella di atterraggio + filo a piombo tratteggiato fino all'ombra; silhouette del gatto sopra il terreno quando una colonna davanti lo copre (`core/occlusion.ts`).
- **Stelle** (3 per livello): tutti i pesci in una partita, tempo entro `par` (secondi, opzionale nel livello), nessuna vita persa. Pesci e tempo si ricavano dai record salvati (anche salvataggi vecchi); "senza danni" è un flag nuovo nel salvataggio. Si accumulano fra partite diverse.
- **Livello 4 (La radura)**: introduce i funghi elastici; rupe muschiosa e guglia di roccia a +4 raggiungibili solo col rimbalzo tenuto + doppio salto.
- **Ambientazione esterna** (sostituisce la casa): livelli Il prato, Le rocce, Il ruscello, La radura.
  - Materiali (`tiles`): `prato` (predefinito a h1), `fiorito`, `erbaalta`, `sentiero`, `ciottoli`, `ghiaia`, `sabbia`, `roccia` (predefinito sopra h1), `muschio`, `lastre`, `assi`. Solo estetici.
  - Colonne a strati: in cima il materiale, sotto il suo "corpo" (terra; arenaria per la sabbia), più in basso roccia. 3 varianti per materiale scelte dall'hash della cella.
  - Acqua al posto del vuoto: superficie a z 0,2 (copre il piede delle colonne, che ha una fascia bagnata), animata in 16 fotogrammi, più chiara vicino a riva, schiuma sui lati che toccano terra. Oltre 2 celle dal bordo un TileSprite ripetuto riempie i limiti della camera. Un gatto che cade affonda sotto la superficie.
  - Decorazioni senza collisione piazzate in automatico (ciuffi, fiori, canne sulle rive, felci, sassi, ninfee), mai sulle celle con entità o percorsi.
  - Disegno: `render/outdoorArt.ts` (Canvas 2D con texture applicate ai fianchi obliqui via trasformazioni affini), registrato in un atlante di pagine 2048×2048 (`render/outdoorTextures.ts`) per tenere basso il numero di draw call. I gatti (`render/catArt.ts`) usano lo stesso Pen su Canvas: contorno marrone caldo e luce morbida dall'alto.
  - Il builder dei livelli rende sabbia le celle a h1 che toccano l'acqua.
- **Rendering** (misurato: con GPU il gioco è al vsync e il JS pesa < 3% del frame; il limite, dove c'è, è il fill-rate): WebGL senza MSAA (`antialiasGL: false`, tutto è sprite texturizzato), frame dell'atlante ritagliati ai pixel visibili (i margini trasparenti costano comunque blending), una sola immagine per colonna con i cubi visibili e l'oscuramento per altezza già nella texture (niente overdraw delle facce superiori coperte).
- **HiDPI (Retina)**: con `devicePixelRatio` ≥ 1,5 e WebGL hardware il canvas è 2× (`render/hidpi.ts`): camere con zoom 2 centrate sulla griglia di progetto 960×540 (l'impaginazione usa `VIEW`, non `scene.scale`), testi a risoluzione 2, atlante e gatti disegnati a 2× mantenendo le dimensioni logiche dei frame. Limite a 2× (un 3× costerebbe 2,25× i pixel); con WebGL software (SwiftShader, llvmpipe) resta 1×. I controlli touch usano le coordinate mondo del puntatore.
