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
| Dash | K / Shift | B |
| Miao | L | Y |
| Ruota vista ⟲ / ⟳ (90°) | Q / E | LB / RB |
| Pausa | Esc | Start |
| Audio on/off | M | — |
| Opzioni (dal menu) | O | Y |

"Su" = verso l'alto dello schermo (diagonale nel mondo). Movimento libero con fisica, accelerazione/attrito.

## Abilità del gatto
- **Salto** ad altezza variabile (rilascio anticipato = salto più basso) + **doppio salto** in aria. Coyote time ~100 ms, jump buffer ~100 ms.
- **Dash**: scatto orizzontale nella direzione corrente, anche in aria (1 per salto), cooldown ~0.6 s, gravità sospesa durante il dash.
- **Graffio**: hitbox breve davanti al gatto; uccide i nemici base (1 colpo) e rompe oggetti rompibili.
- **Salto in testa**: cadendo sopra un nemico (piedi nella metà alta della sua hitbox al passo prima) lo colpisce come un graffio e rimbalza (~1,4 caselle, ~2,4 tenendo premuto il salto), restituendo doppio salto e scatto in aria. Il riccio appallottolato no: le spine fanno male. Il boss non si colpisce così. Logica pura in `core/stomp.ts`.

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
- **Assi vecchie** (`crumbles`, `{x, y, z?}`): una lastra di assi crepate (spessa 0,25, in cima a `z`, predefinito la superficie della cella; sull'acqua `z` obbligatorio). Calpestata trema 0,55 s, poi crolla; torna dopo 3 s (non se il gatto occupa il suo spazio). Logica pura in `core/mechanics.ts`.
- **Leve** (`switches`, `{x, y, bridge: [[x,y]...], z?, gate: [[x,y]...]}`): un graffio la tira per sempre (resta tirata anche dopo un respawn). Sulle celle `bridge` emerge dall'acqua un ponte di zattere con la cima a `z` (predefinito: quota della leva); le palizzate sulle celle `gate` (alte 3 blocchi, invalicabili) sprofondano.
- **Vento** (`winds`, `{x, y, w, d, dx, dy, strength, on?, off?}`): sulle w×d celle spinge il gatto a `strength` caselle/s lungo (dx, dy) per `on` s (predefinito 2), poi tace `off` s (0 = sempre). Raffiche con 0,3 s di rampa; le foglie cominciano a muoversi 0,6 s prima. La spinta si somma al movimento ma non diventa slancio (fermo, il gatto viene trascinato; contro vento cammina più piano). Il vento non è mai necessario per completare un livello: le regole dei salti valgono senza.
- **Ghiaccio e fango** (materiali `ghiaccio`, `fango`): sul ghiaccio accelerazione ×0,18, attrito ×0,05, velocità massima ×1,15 (si scivola); nel fango velocità ×0,5, attrito ×1,5. I salti non cambiano, ma dal fango si salta al massimo 1 casella di vuoto (regola livelli). `SURFACES` in `config.ts`.
- **Funghi elastici** (`cushions`): atterrarci (o camminarci sopra) rilancia il gatto in alto: ~2,4 caselle, ~4,5 tenendo premuto il salto. Il rimbalzo restituisce doppio salto e scatto in aria. Regola livelli: dal fungo si sale fino a +4 su una cella distante al massimo 1 casella di vuoto (rimbalzo tenuto + doppio salto; verificato in `cushion.test.ts`).

## Contenuti MVP
- Menu principale (Nuova partita / Seleziona livello / Opzioni) → Livello 1 → 2 → 3 → schermata vittoria. Game over schermata (Invio ricomincia, Esc menu).
- L1 tutorial (movimento, salto, pesci, uscita); L2 dash + rompibili + nemici; L3 piattaforme mobili + trappole + tutto insieme.
- HUD: vite, pesci raccolti / richiesti, tempo.
- Grafica disegnata da codice su Canvas 2D (vedi "Ambientazione esterna" sotto).
- SFX generati via Web Audio (salto, miao al danno, graffio, pickup, dash, porta aperta, boing dei funghi).
- Musica procedurale (`core/music.ts`): un tema per i menu e uno per livello (tonalità, scala, giro di accordi, tempo), composto in un loop deterministico di basso, arpeggio, melodia e percussioni; suonato da `AudioSystem` con scheduler a lookahead. Parte al primo input (regole autoplay), si abbassa in pausa, si ferma nelle schermate finali, M silenzia tutto.

## Formato livelli (JSON nostro; si disegnano con l'editor integrato, `?editor`)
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
  "crumbles":    [{ "x": 3, "y": 3, "z": 1 }],
  "switches":    [{ "x": 0, "y": 1, "bridge": [[3,2],[3,3]], "gate": [] }],
  "winds":       [{ "x": 0, "y": 0, "w": 2, "d": 1, "dx": 1, "dy": 0, "strength": 3, "on": 1.5, "off": 1.5 }],
  "hints":       ["Spazio: salta"],
  "par":         60
}
```
`z` delle entità omesso = sopra la superficie della cella. `tiles` opzionale = matrice tipo materiale per colore/stile.

## Fuori scope MVP
Arrampicata.

## Decisioni emerse durante lo sviluppo
- **Facing**: segue la velocità quando il gatto si muove (un tasto rilasciato un frame prima dell'altro non lo fa girare), l'input quando è fermo.
- **Scatto**: a fine scatto la velocità torna a quella di corsa (niente scivolata); saltare durante lo scatto lo interrompe mantenendo lo slancio. Durante lo scatto a terra il gatto resta "a terra" (salto pieno disponibile).
- **Piattaforme e nemici** sostano ai capolinea (piattaforme 1 s, nemici 0.4 s). Le piattaforme vanno progettate **a filo** con il terreno dove attraccano: il gatto (alto 0.6) passa sotto una piattaforma sospesa a +1.
- **Checkpoint prima dei salti senza ritorno**: morire riporta all'ultimo checkpoint, quindi un checkpoint oltre un salto a senso unico può bloccare il livello.
- **Rimappatura gamepad**: schermata Opzioni; ogni azione (salto, scatto, graffio, pausa) ha ≥ 1 tasto e un tasto appartiene a una sola azione (assegnarlo a un'altra lo sposta; se un'azione resta senza tasti eredita quelli precedenti). D-pad non assegnabile. Navigazione del menu opzioni con tasti fissi (A/B/d-pad) per poter sempre annullare una mappatura sbagliata. Salvata in `localStorage`; dati non validi → predefiniti.
- **Progressi salvati** (`localStorage`): solo livelli completati, con miglior numero di pesci e miglior tempo, tenuti separati (un record può migliorare senza l'altro). Livello N sbloccato se N−1 è completato. Il tempo conta solo il gioco attivo (pausa e animazione d'uscita escluse). Nessun salvataggio a metà livello.
- **Rimappatura tastiera** (schermata Comandi, insieme al gamepad): 10 azioni (4 direzioni, salto, scatto, graffio, ruota vista sx/dx, pausa) con 2 tasti ciascuna, salvate per codice fisico (`KeyboardEvent.code`, funziona con qualsiasi layout) in `localStorage` (`gattoMiao.keyBindings`). Un tasto già usato altrove viene scambiato; rifiutato se un'azione resterebbe senza tasti. Canc svuota uno slot. M (audio), Tab, Meta, F5/F11/F12 non assegnabili; Esc annulla l'ascolto, quindi resta solo come tasto pausa predefinito. I suggerimenti dei livelli usano segnaposto (`{jump}`, `{move}`…) riempiti con i tasti del giocatore.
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
- **Livelli 5–8**, uno per meccanica nuova; le isole sono a più di 6 celle d'acqua, quindi le meccaniche non si possono saltare:
  - **5 Le assi vecchie**: passerelle di assi fragili tra le isole e una scala di assi (+1 a gradino) fino alla roccia a h4.
  - **6 Il mulino**: la leva sull'isola di partenza alza il ponte sul fiume (7 celle); sull'isola B un muro di roccia h4 chiude il giardino della cuccia, unica entrata una palizzata, abbassata dalla leva in cima allo sperone (h3).
  - **7 Il passo del vento**: passerelle larghe 1 battute da raffiche trasversali.
  - **8 Lo stagno ghiacciato**: ghiaccio con buchi, corsia di fango con granchio (più veloce del gatto nel fango), leva che alza un ponte nel vento verso la cuccia, passerella di assi facoltativa verso un'isola con un pesce.
- **Verifica livelli** (`npm test`, `tests/unit/support/levelGraph.ts`): la raggiungibilità conta assi e ponti come superfici, palizzate chiuse come colonne +3, e tira le leve raggiunte ripetendo finché non se ne aggiungono altre (sono permanenti); dai checkpoint si parte con le leve raggiungibili dallo spawn già tirate.
- **Ambientazione esterna** (sostituisce la casa): livelli Il prato, Le rocce, Il ruscello, La radura.
  - Materiali (`tiles`): `prato` (predefinito a h1), `fiorito`, `erbaalta`, `sentiero`, `ciottoli`, `ghiaia`, `sabbia`, `roccia` (predefinito sopra h1), `muschio`, `lastre`, `assi`, `ghiaccio`, `fango`. Estetici, tranne ghiaccio e fango (vedi Pericoli).
  - Colonne a strati: in cima il materiale, sotto il suo "corpo" (terra; arenaria per la sabbia), più in basso roccia. 3 varianti per materiale scelte dall'hash della cella.
  - Acqua al posto del vuoto: superficie a z 0,2 (copre il piede delle colonne, che ha una fascia bagnata), animata in 16 fotogrammi, più chiara vicino a riva, schiuma sui lati che toccano terra. Oltre 2 celle dal bordo un TileSprite ripetuto riempie i limiti della camera. Un gatto che cade affonda sotto la superficie.
  - Decorazioni senza collisione piazzate in automatico (ciuffi, fiori, canne sulle rive, felci, sassi, ninfee), mai sulle celle con entità o percorsi.
  - Disegno: `render/outdoorArt.ts` (Canvas 2D con texture applicate ai fianchi obliqui via trasformazioni affini), registrato in un atlante di pagine 2048×2048 (`render/outdoorTextures.ts`) per tenere basso il numero di draw call. I gatti (`render/catArt.ts`) usano lo stesso Pen su Canvas: contorno marrone caldo e luce morbida dall'alto.
  - Il builder dei livelli rende sabbia le celle a h1 che toccano l'acqua.
- **Rendering** (misurato: con GPU il gioco è al vsync e il JS pesa < 3% del frame; il limite, dove c'è, è il fill-rate): WebGL senza MSAA (`antialiasGL: false`, tutto è sprite texturizzato), frame dell'atlante ritagliati ai pixel visibili (i margini trasparenti costano comunque blending), una sola immagine per colonna con i cubi visibili e l'oscuramento per altezza già nella texture (niente overdraw delle facce superiori coperte).
- **HiDPI (Retina)**: con `devicePixelRatio` ≥ 1,5 e WebGL hardware il canvas è 2× (`render/hidpi.ts`): camere con zoom 2 centrate sulla griglia di progetto 960×540 (l'impaginazione usa `VIEW`, non `scene.scale`), testi a risoluzione 2, atlante e gatti disegnati a 2× mantenendo le dimensioni logiche dei frame. Limite a 2× (un 3× costerebbe 2,25× i pixel); con WebGL software (SwiftShader, llvmpipe) resta 1×. I controlli touch usano le coordinate mondo del puntatore.
- **Editor di livelli** (`?editor`, `src/editor/`): pagina DOM senza Phaser; `model.ts` sono le modifiche pure del JSON (testate), `EditorApp.ts` l'interfaccia (griglia dall'alto su canvas 2D, pannelli). Verifica live con `parseLevel` e `level/graph.ts` (le stesse regole di `npm test`, spostate in `src` per questo), più tempo obiettivo suggerito (2 × stima + 5 s, arrotondato a 5). Il livello in lavorazione è in `localStorage` (`gattoMiao.editorLevel`); «Prova» lo copia in `gattoMiao.customLevel` e apre `?play=custom`: il gioco lo carica da lì (chiave livello `custom`), non salva progressi e a fine livello, Game Over o «Torna all'editor» in pausa riapre l'editor.
- **Campanellino segreto** (`bell`, `{x, y, z?}`, uno per livello): oggetto fluttuante, nascosto fuori dal percorso principale. Si salva nel record del livello (`bell: true`) solo completando il livello in una corsa in cui lo si è preso; non si perde con corse successive. Sblocca razze extra: Bianco neve (2), Argento tigrato (4), Persiano crema (6), Bengala (8) (`bells` in `core/breeds.ts`); le 8 razze originali restano libere. `npm test` verifica che ogni livello abbia un campanellino raggiungibile.
- **Fantasma** (`core/ghost.ts`): posizione del gatto campionata a 20 Hz di tempo di gioco (pause escluse), salvata a fine livello se più veloce della precedente, in centesimi di casella (`gattoMiao.ghost.<livello>`, max 10 min). In gioco una sagoma azzurra semitrasparente la ripercorre sincronizzata col cronometro del livello (posa corsa/salto/caduta e direzione ricavate dal movimento). Disattivabile nelle Impostazioni.
- **Statistiche** (`core/stats.ts`, `systems/statsStore.ts`, scena `Stats`): contatori a vita (tempo di gioco, pesci, vite perse, nemici, cassette, salti, livelli finiti, game over) salvati in `gattoMiao.stats` con scritture raggruppate (max 1 al secondo; subito a fine livello e al Game Over). Completamento % = (livelli finiti + stelle + campanellini) / (livelli × 5).
- **Impostazioni** (scena `Settings`, `systems/settings.ts`): volume musica ed effetti 0–10 (bus audio separati; 10 = il mix di progetto), modalità assistita (un colpo riporta al checkpoint senza costare vite, l'HUD mostra × ∞; coyote time e jump buffer ×2,5), scosse e lampi (camera shake e flash rosso), testo grande (HUD, suggerimenti e messaggi ×1,3), fantasma del record. ←/→ cambiano, Invio fa avanzare (i volumi ripartono da 0 dopo 10).
- **Polish**:
  - **Pose da fermo**: fermo a terra senza fare nulla, dopo 4 s il gatto si siede (coda che oscilla), dopo 10 s si accuccia a dormire con una «z» che sale (`SIT_AFTER`, `SLEEP_AFTER` in `core/catPose.ts`; pose `sit` e `sleep` in tutte le viste).
  - **Passi**: a ogni appoggio del ciclo di corsa un passo sommesso diverso per terreno (erba, terra battuta, sabbia, pietra, legno — anche zattere, assi e ponti —, ghiaccio, fango).
  - **Transizioni**: iride centrata sul gatto che si apre all'inizio del livello e si chiude alla fine (anello di triangoli: le linee molto spesse non vengono disegnate in WebGL); dissolvenza in apertura dei menu.
  - **Atmosfera** (`mood` nel livello: `alba`, `tramonto`, `nuvole`, `gelo`): velatura colorata in moltiplicazione su tutta la scena (un solo quad). Livelli: 4 tramonto, 5 alba, 7 nuvole, 8 gelo.
- **Aggrappo al bordo**: in aria contro una parete, con i piedi al massimo 0,3 sotto la sua cima, il gatto si tira su. Mai oltre +2 sopra l'ultimo appoggio (`lastGroundZ`), quindi muri a +3 e palizzate restano invalicabili e un salto singolo non sale +2: le capacità misurate (`jumpability.test.ts`) e le regole dei livelli non cambiano, l'aggrappo perdona solo i salti mancati di poco.
- **Indicatore del bordo**: in aria, sul primo bordo più alto dei piedi entro 1,5 caselle nella direzione del gatto compare un rombo pulsante: verde se ci si arriva ancora (salita rimasta + doppio salto se non usato + aggrappo), rosso se no (`ledgeAhead` in `core/cat.ts`).
- **Camera che anticipa**: si sposta verso dove corre il gatto (0,28 s di strada, max 90 px), con smorzamento.
- **Accessori** (`core/accessories.ts`): collare col campanello (libero), fiore (3 stelle), fiocco (6), bandana (12), cilindro (18), corona (8 campanellini). Disegnati dentro le texture del gatto, in tutte le viste e pose (contorno compreso), sopra la testa o al collo; la famiglia di texture è `razza~accessorio` (`skinOf`). Si scelgono in Scegli il gatto con ←/→; si salva solo se sbloccato (`gattoMiao.accessory`).
- **Nome del gatto** (N in Scegli il gatto, o tocco sulla riga del nome; `window.prompt`, max 14 caratteri, `gattoMiao.catName`): sotto la testa nell'HUD e nel titolo delle statistiche.
- **Condivisione livelli** (`core/levelCode.ts`): codice = `g1.` + JSON del livello compresso deflate-raw (CompressionStream) in base64url; viaggia nell'hash del link (`#lvl=`), quindi non passa dal server e non tocca il service worker. All'avvio il gioco legge l'hash, lo toglie dall'indirizzo, valida il livello (`parseLevel`), lo aggiunge alla galleria e lo avvia. Galleria (`systems/galleryStore.ts`, `gattoMiao.gallery`, max 40, id = hash FNV del codice, i doppioni risalgono in cima): livello, record (tempo, pesci). Chiave livello in gioco `gallery:<id>`: come i livelli dell'editor non conta per i progressi; a fine livello, Game Over o «Torna ai livelli condivisi» in pausa si torna alla scena `Gallery`. I livelli personalizzati usano a rotazione uno dei temi musicali dei livelli.
- **Livello 9 «Il faro» e boss gabbiano** (`core/boss.ts`, `entities/Seagull.ts`, `boss` nel livello: cella centro arena + `radius`): volteggia alto (irraggiungibile) lanciando sassi dove sta il gatto (ombra che si stringe, 0,9 s di caduta, raggio 0,45); poi mira (tessera rossa che segue il gatto per 0,8 s, poi si blocca), si tuffa (0,5 s; toccarlo ferisce) e resta stordito a terra: solo allora il graffio lo colpisce. 3 colpi; a ogni colpo volteggia meno, resta stordito meno e lancia più sassi. Finché vola la cuccia resta chiusa anche con i pesci (`bossAlive` in `LevelState`). Vite nell'HUD in alto al centro. La stima del percorso aggiunge 20 s di combattimento.
- **Mappa del mondo** (scena `Map`, menu → Seleziona livello o P): un'isola per livello (2×2 blocchi del terreno nel materiale del livello; il faro ha una torre), sentiero tratteggiato (dorato dove il livello precedente è finito), stelle e campanellino sotto ogni isola, la testa del gatto sull'isola scelta. ←/→ livello, ↑/↓ variante, Invio gioca, L l'elenco classico (`LevelSelect`, rimasto).
- **Varianti** (`core/variants.ts`), sbloccate dalle stelle totali dopo aver finito il livello: **Notte** (6★: buio con una pozza di luce attorno al gatto, `render/night.ts`), **Specchio** (12★: livello specchiato sinistra-destra, `mirrorLevel`; `npm test` verifica che ogni livello specchiato resti completabile), **Cronometro** (18★: il tempo obiettivo diventa un limite; scaduto, il livello ricomincia con le stesse vite). Chiave `livello@variante`: record e fantasma propri, nessun campanellino, non contano per stelle, campanellini o sblocchi; finita una variante si torna alla mappa.
- **Livelli 1–8 ingranditi** (da 1,4× a 1,9× la superficie), ognuno con una sezione nuova fatta delle sue meccaniche: 1 un prato oltre un canale di 2 celle; 2 una sporgenza e un secondo salto con scatto verso l'isola D (nuova cuccia); 3 una zattera dalle rocce all'isola E (nuova cuccia); 4 un secondo fungo verso una rupe a +4; 5 passerelle di assi verso due isole a sud; 6 una seconda leva che alza un ponte e una terza che apre un recinto di roccia con palizzata; 7 una terza passerella nel vento verso la nuova cuccia; 8 una seconda pista ghiacciata con buchi e una rana. Più pesci richiesti, checkpoint e tempi obiettivo ricalcolati.
- **Difficoltà coerente** (`difficulty` in `level/graph.ts`): sul percorso ottimo ricostruito (programmazione dinamica sui sottoinsiemi di pesci) ogni mossa ha una durezza 0..1: salto = celle di vuoto / limite della regola per il suo dislivello (+2 vale almeno 0,8), rimbalzo 0,7, assi 0,5, vento 0,4, zattera 0,3, ghiaccio 0,25, fango 0,2. `npm test` confronta ogni livello con il profilo dei livelli originali salvato in `tests/unit/difficulty.baseline.json`: nessuna mossa più dura del picco originale, densità (durezza ogni 10 s di percorso) entro ±25% (o ±0,3), superficie almeno +40%, percorso più lungo.
- **Salvataggio esportabile** (`core/saveCode.ts`, Impostazioni → Esporta / Importa salvataggio): tutte le chiavi `gattoMiao.*` di localStorage tranne i fantasmi, in JSON compresso deflate-raw e base64url dietro `gmsave1.`. Esporta copia il codice (e lo mostra in un prompt, per i telefoni); Importa lo valida, chiede conferma, sostituisce le chiavi `gattoMiao.*` e ricarica la pagina.
- **Bundle**: Phaser (1,2 MB) è in un chunk separato (`advancedChunks` di rolldown in `vite.config.ts`): un aggiornamento del gioco cambia solo il chunk del nostro codice (~210 kB), Phaser resta nella cache del browser e del service worker. L'editor è caricato a parte (import dinamico, solo con `?editor`).
- **Test e2e**: le pressioni di tasto nei menu aspettano due frame del browser (`press`/`frames` in `tests/e2e/helpers.ts`) invece di attese a tempo; Playwright ritenta una volta un test fallito (due in CI): su una macchina carica un timeout passa al secondo tentativo, un errore vero fallisce due volte.
- **CI**: il deploy esegue anche la suite Playwright (Chromium headless) prima della build pubblicata; il workflow `Tests` fa gli stessi controlli (typecheck, unit, e2e) su pull request e branch diversi da `main`. In caso di errore i risultati sono caricati come artefatto.
- **GameScene** divisa: `scenes/game/build.ts` (entità del livello), `feedback.ts` (suoni ed effetti degli eventi del gatto), `combat.ts` (cosa colpisce il graffio), `contacts.ts` (pesci, campanellino, checkpoint, cuccia, danni, caduta).
- **Qualità bassa** (Impostazioni, `render/quality.ts`, letta all'avvio: cambiarla ricarica la pagina): canvas 1× anche su Retina, niente decorazioni né velatura dell'atmosfera, acqua animata a metà velocità. **F3** in gioco mostra FPS e numero di oggetti. Misurato con Chromium senza GPU (WebGL software, simile a un telefono lento): 47–54 FPS con qualità normale sui livelli grandi e nella Notte, 55–57 con qualità bassa.
- **Rifiniture**:
  - **Boss**: un grido quando comincia a mirare; nell'ultima fase (1 vita) due picchiate di fila (la seconda con mira più breve, 0,55 s) prima di restare stordito; nella variante Notte bersaglio e ombre dei sassi sono disegnati sopra il buio.
  - **Notte**: pesci, campanellino e cuccia hanno un alone luminoso sopra il buio; 14 lucciole vagano sul livello.
  - **Suggerimenti contestuali** (`scenes/game/tips.ts`): la prima volta che il gatto passa entro 2,5 caselle da una meccanica (assi, leva, vento, ghiaccio, fango, fungo, zattera, ognuno dei tre nemici, il boss) o si aggrappa a un bordo, un suggerimento la spiega; ognuno compare una sola volta per giocatore (`gattoMiao.tips`), mai nei primi 5 s del livello né nei livelli personalizzati.
  - **Arrampicata**: dopo l'aggrappo il gatto mostra per 0,18 s una posa con le zampe anteriori sul bordo e lo sprite risale di 14 px fino al punto d'arrivo.
- **Touch**: pulsanti più grandi (SALTO r 60, SCATTO e GRAFFIO r 46) con area di tocco 1,5× il raggio e opzione «Pulsanti touch grandi» (×1,25); la base della levetta segue il pollice quando scivola oltre il bordo (la levetta non resta mai «a fondo corsa»); a riposo una sagoma tenue indica dove toccare. **Vibrazione** (`systems/haptics.ts`, disattivabile): 8 ms al tocco dei pulsanti, schema breve quando vieni colpito, 50 ms quando colpisci il boss; solo giocando col touch.
- **Mondo 2 · Il bosco d'autunno** (livelli 10–18; la mappa mostra un mondo alla volta, `WORLD_SIZE` = 9, si passa all'altro oltre l'ultima isola o con le frecce ai lati). Materiale nuovo `foglie` (erba coperta di foglie), atmosfera `autunno`. Meccaniche nuove:
  - **Funghi mobili** (`movingCushions: [{ path, speed }]`): un fungo elastico che si sposta lungo celle a quota costante, con 0,6 s di sosta ai capi; il grafo lo conta come fungo su ogni cella del percorso.
  - **Pedane a tempo** (`plates`: come `switches` più `time`): si attivano calpestandole (non col graffio); per `time` secondi alzano i ponti e abbassano le palizzate, poi tutto torna com'era (chi è sul ponte cade; una palizzata risale solo quando il gatto è uscito dalla sua cella). Ripremerla fa ripartire il tempo; negli ultimi 2 s lampeggia e ticchetta. Nel grafo valgono come leve (ottimistico).
  - **Correnti ascensionali** (`winds` con `up`: quota): dentro l'area il gatto riceve un'accelerazione verso l'alto di 46 caselle/s² (più della gravità) fino a 0,45 sopra `up`, velocità massima 6,5; rispettano raffiche `on`/`off`; le foglie salgono. Regola livelli (verificata in `world2.test.ts`): dall'area si atterra su celle fino a quota `up` entro 2 caselle (in cima serve il doppio salto per la seconda).
  - **Marea** (`tide: { dry, wet }`): ogni cella di altezza 1 si allaga per `wet` s dopo `dry` s all'asciutto (1,5 s per salire e scendere); con l'acqua oltre l'85% stare sul terreno basso costa una vita. Partenza e checkpoint dei livelli con marea stanno più in alto (test).
  - **Corvo** (`boss.kind: 'corvo'`, livello 18): il gabbiano scuro, più veloce del 25%.
  - I livelli del mondo 2 si specchiano anche loro (variante Specchio); l'editor li apre e li salva, mostra le meccaniche nuove ma non le modifica ancora.
- **Sfida del giorno** (`core/daily.ts`, menu → Sfida del giorno o D): un livello generato dalla data (uguale per tutti quel giorno): catena di 6–8 isole con salti entro le regole (vuoto ≤ `maxGap` − 1), passerelle di assi sui vuoti larghi (7–9), un fungo per le salite di +3/+4, pesci, qualche granchio, un checkpoint a metà, tema e atmosfera a caso. Ogni candidato passa da `parseLevel` e dalla raggiungibilità (cuccia e pesci dalla partenza, cuccia dal checkpoint): il primo valido fra i semi del giorno è il livello; `npm test` lo verifica per tutti i giorni di un anno. Record per giorno in `gattoMiao.daily` (ultimi 60 giorni); chiave livello `daily:AAAA-MM-GG`, trattata come livello personalizzato (non conta per i progressi).
- **Impronte e album** (`core/prints.ts`, `systems/printStore.ts`, scena `Album`, menu o B): tre impronte d'oro per livello, piazzate in automatico su celle raggiungibili libere, il più lontano possibile da partenza e cuccia, distanti almeno 4 caselle tra loro (stesse posizioni a ogni partita; test per ogni livello). Si salvano appena raccolte (non serve finire il livello); niente impronte nelle varianti e nei livelli personalizzati. L'album ha una scheda per razza (una ogni 4 impronte) e il diploma di gatto esploratore con tutte (3 per livello: 108 con 36 livelli). Contano nel completamento delle statistiche.
- **Editor e mondo 2**: strumenti per pedane a tempo (come la leva, con durata), funghi mobili (percorso come i nemici), correnti ascensionali (si trascina l'area, quota di arrivo), e la marea nelle proprietà del livello (secondi asciutto/allagato). La gomma toglie anche pedane e funghi mobili.
- **Colori per daltonici** (Impostazioni, `render/palette.ts`): blu e arancio al posto di verde e rosso per rombo del bordo, cuccia aperta nell'HUD, pedane attive e bersaglio del boss; sul rombo compaiono anche ✓ / ✕.
- **CI**: build (typecheck, unit, build pubblicata) ed e2e in job paralleli; gli e2e divisi in 2 shard paralleli, con la cache dei browser Playwright; il deploy parte solo se passano tutti. Stessa struttura nel workflow `Tests` per PR e branch.
- **NAS**: `main` si pubblica insieme su GitHub e su `ssh://emanuele@emanuele-nas/volume1/git/gattoMiao.git` (due push URL su `origin`).
- **Mirror NAS** (`tools/nas-sync.sh`, copiato in `/volume1/git/nas-sync.sh`): porta sul NAS i branch di GitHub (repo pubblico, via HTTPS), solo in avanti: un branch più avanti sul NAS resta com'è, uno divergente viene segnalato e lasciato. Va pianificato da DSM → Pianificazione attività (utente `emanuele`, ogni ora: `sh /volume1/git/nas-sync.sh`): sul NAS non c'è `crontab` per gli utenti.
- **File divisi**: `render/waterArt.ts` (acqua, schiuma, decorazioni), `render/hazardArt.ts` (rovi, cardi, fango), `editor/ui.ts` (strumenti, direzioni, stile).
- **Test visivi** (`npm run test:visual`, `playwright.visual.config.ts`, `tests/visual/`): screenshot di 9 livelli in modalità congelata (`?debug=1&freeze&clock=manual`: niente acqua animata, tween, transizioni, HUD; camera senza inseguimento morbido) confrontati con le immagini di riferimento (tolleranza 0,2% dei pixel). Solo in locale: i riferimenti sono resi su macOS. Dopo un cambio voluto della grafica: `npm run test:visual -- --update-snapshots`.
- **Mondo 3 · La città dei canali** (livelli 19–27, terza pagina della mappa): tetti sopra i canali. Materiale `tegole` (tegole di coppi rosse su muri intonacati con finestre; scivolose: accelerazione ×0,35, attrito ×0,12, velocità ×1,05), atmosfera `sera`. Meccaniche nuove:
  - **Fumo dei comignoli**: correnti ascensionali con `smoke: true` (solo l'aspetto: sbuffi grigi invece di foglie).
  - **Corde tese** (`ropes: [{ from, to, z }]`, lungo una riga o una colonna, pali alle estremità): un solido largo 0,28 a quota `z`; ci si cammina sopra restando sulla linea, uno spostamento laterale fa cadere (`world3.test.ts`). Nel grafo sono superfici a quota `z` (durezza 0,45).
  - **Gatti rivali** (`type: 'gatto'`, disegnati come il gatto nero, ingrigiti): vedono da 3,4 caselle sulla loro quota, soffiano (0,3 s), scattano a 2,1× la velocità (max 4) per 1,6 s, poi si siedono stanchi 1,1 s e tornano. Due graffi: il primo li stordisce 1,3 s (innocui), il secondo li mette fuori gioco; un graffio colpisce una volta sola.
  - Livello 27 «Il tetto più alto»: il corvo sopra i tetti.
  - Editor: strumento corda (due clic sui pali) e opzione «fumo» per le correnti; il gatto rivale è tra i tipi di nemico.
- **Mondo 4 · Il giardino delle lanterne** (livelli 28–36, quarta pagina della mappa; `tools/build-world4.mjs` genera solo questi): giardino di prato, aiuole, ghiaia e ciottoli sulle rive, atmosfera nuova `lanterne` (velatura blu-viola). La rotazione della vista diventa una meccanica:
  - **Passerelle di luce** (`lightBridges: [{ cells, z, view }]`, `entities/LightBridge.ts`): celle solide (spesse 0,15, cima a `z`) solo quando la vista è ruotata di `view` quarti in senso orario (0..3). Accese: rombi dorati che luccicano; spente: contorno tenue e, sulla cella centrale, i giri che servono (⟳, ⟳⟳, ⟲; `core/lightBridges.ts`). Si aggiornano nel passo fisso prima del gatto: ruotare via spegne la passerella sotto il gatto (cade); accendendola dentro il gatto, le celle che lo toccano aspettano che esca. Suono `shimmer`. Specchio: `view` → (4 − `view`) mod 4. Nel grafo sono superfici a quota `z` (durezza 0,35, +0,6 s per girare la vista salendoci), ma non si passa direttamente da una passerella a un'altra di vista diversa (ruotare in volo non è una regola). Il loader rifiuta celle dove il terreno arriva a `z`.
  - **Passerelle d'ombra** (mondo 5, `lightBridges: [{ cells, z, view, shadow: true }]`): il contrario, solide in tutte le viste tranne `view`, dove la luce le scioglie. Pietra viola scuro; sciolte mostrano ⟳ (basta un giro qualsiasi). Nel grafo ogni superficie di passerella ha la maschera delle viste in cui è solida (`bridgeViewMask`): si passa direttamente da una passerella all'altra solo se una vista le regge entrambe. Livelli 37-45 in `tools/build-world5.mjs`.
  - **Scatole di cartone** (`boxes: [{ a, b }]`, `core/boxes.ts`, `entities/CardBox.ts`): da terra, col centro entro 0,28 dal centro di una scatola, il gatto esce dall'altra (stessa direzione, velocità azzerata, polvere, suono `box`, rumble); la coppia si riattiva quando il gatto è a più di 0,7 da entrambe. Nastro colorato uguale sulle due scatole della coppia. Nel grafo: mossa `box` da 0,6 s.
  - Un tratto che deve richiedere passerella o scatola è largo almeno 7 celle d'acqua (le regole di salto ne permettono 6 in piano).
  - Livello 36 «Il gufo delle lanterne»: boss `kind: 'gufo'` (palette fulva, occhi arancio, 30% più veloce del gabbiano); vinto il gufo, una passerella porta alla cuccia.
  - Suggerimenti contestuali `lightBridge` e `box`; nei suggerimenti dei livelli `{rotateLeft}` / `{rotateRight}` (su touch ⟲ / ⟳).
  - Editor: strumenti passerella di luce (due clic, quota e vista) e coppia di scatole (due clic); la gomma li toglie.
- **Sfida del giorno, schermata** (scena `Daily`, menu o D): oggi e i 13 giorni precedenti, tutti rigiocabili, con record e medaglia (`core/dailyRecords.ts`): 🥇 entro il tempo obiettivo, 🥈 entro 1,5×, 🥉 arrivando alla cuccia. **Serie**: giorni consecutivi completati fino a oggi, o fino a ieri finché oggi non è finito (🔥 nel menu da 2 giorni in su). Finita una sfida si torna a questa schermata.
- **Corse contro un amico** (`core/ghostShare.ts`): dalla mappa, C copia un link `#ghost=<codice>` con il fantasma della tua corsa migliore del livello scelto e il nome del gatto (compresso come i livelli condivisi). Chi lo apre va dritto a quel livello con il fantasma arancione dell'amico e il suo nome sopra; a fine livello un messaggio dice chi ha vinto e di quanto. Il fantasma dell'amico resta in `gattoMiao.rivalGhost` (uno alla volta).
- **Menu iniziale** (`scenes/MenuScene.ts`, `scenes/menu/`):
  - **Sfondo**: acqua animata e un'isoletta del mondo in corso (isole, bosco d'autunno o tetti dei canali: quello del primo livello non finito) con il gatto del giocatore, razza e accessorio, che dorme, si siede e si alza; cuccia, un pesce, decorazioni. L'isola ondeggia piano; la luce segue l'ora reale (alba 5–8, giorno, tramonto 17–20, sera). Cliccandolo il gatto fa le fusa (suono e cuoricini).
  - **Logo** disegnato: lettere arrotondate che entrano rimbalzando, «Miao» più arancio, orecchie da gatto sulla M, un'impronta sopra la i; ogni tanto una lettera saltella.
  - **Pulsante principale**: «Continua · Livello N · nome» al primo livello non finito (all'inizio «Gioca»; con tutto finito apre la mappa). Sotto, quattro schede con stato: Mappa (livelli finiti), Sfida del giorno (medaglia di oggi o serie), Il tuo gatto (nome o razza), Album (impronte). «Altro…» (X) apre Nuova partita (chiede conferma se ci sono progressi), Comandi, Impostazioni, Statistiche, Elenco dei livelli, Livelli condivisi, Editor, Lingua.
  - **Barra in alto**: stelle, campanellini, impronte, serie della sfida; a destra lingua (IT/EN, F) e audio (M).
  - **Comandi in basso** solo per il dispositivo in uso: una riga di tastiera, oppure del gamepad se collegato, niente sugli schermi touch. Le lettere delle scorciatoie stanno nell'angolo delle schede (non su touch).
  - Navigazione: frecce su/giù tra le righe, ←/→ tra le schede, Invio/A; schede alte 86 px (pulsante principale 62, «Altro» 42), comode al tocco. Entrata a cascata.
  - **«Tocca o premi un tasto per iniziare»** alla prima apertura della sessione (sblocca l'audio; mai con `?debug`). **Versione** in basso a destra (`package.json`, `__APP_VERSION__`) e, una volta dopo un aggiornamento, «✨ Novità» con le voci di `core/changelog.ts` (non per un giocatore nuovo).

## Miao, vasi, poteri, amici

Tutto facoltativo: `src/level/graph.ts` non ne tiene conto, quindi un livello deve restare finibile senza. Campi del livello:

- `vases: [{ x, y, contains?: "oggetto" }]`: si rompe se cade di almeno una cella; torna dopo 9 s (25 s se resta in giro).
- `powers: [{ x, y, kind, cells? }]`: `erba` 14 s, `piuma` 15 s, `lucciola` 14 s, `ombra` 10 s, poi ricrescono;
  `gomitolo` copre `cells` alla quota della sua cella, fino a fine livello. Si perdono quando il gatto è colpito.
- `friend: { x, y, id, want: "miao" | "oggetto" | "nemici", n?, thing?, at? }`: uno per livello; l'oggetto perso sta in `at` o in un vaso.

I boss non sentono il miao e vedono il gatto anche con l'ombra.

## Rotazione della vista
- Q / E (gamepad LB / RB, touch ⟲ ⟳ sotto la pausa) ruotano la vista di 90° in senso antiorario / orario. Ogni livello parte nella vista con cui è stato disegnato.
- La rotazione è solo visiva (`core/iso.ts`: il mondo è ruotato nel piano prima della proiezione e traslato nel quadrante positivo, così le celle restano celle); fisica, livelli e ghost restano in coordinate del mondo. I comandi seguono lo schermo (destra = destra), la direzione disegnata di gatto e nemici è proiettata nella vista corrente.
- Al cambio: breve dissolvenza, il terreno viene ricostruito (le facce visibili dipendono dalla vista), gli oggetti piazzati una volta si spostano tramite `render/relayout.ts` (con i loro tween), la camera tiene il gatto nello stesso punto dello schermo.
- Binding salvati prima della rotazione: le nuove azioni prendono Q/E e LB/RB; RB viene tolto allo scatto (che lo aveva come secondo tasto), altrimenti si ripiega su tasti liberi ([ ] …, LT/RT).
