# Architettura della nostra versione

Che cosa cambia rispetto a OpenPartyGames (commit `a740a18`). Per il resto valgono `CLAUDE.md` e `CONTRIBUTING.md`.

## Italiano
- Testi in `packages/i18n/src/it/`. `LOCALES` contiene en e it (l'ebraico dell'originale è stato tolto); `OFFERED_LOCALES` solo it. Con una sola lingua offerta il selettore non compare.
- `apps/web/src/main.tsx` apre l'app in italiano. `?lang=en` mostra ancora l'inglese. La stanza usa i contenuti della lingua di chi la crea.
- Un pacchetto con `"startsOff": true` è un extra: in una stanza nuova parte spento. Il dato passa dalla colonna `starts_off` di D1 (migrazione `0003`) a `PackMeta.startsOff`; `RoomCore` conserva poi la scelta del VIP. Dopo aver cambiato i pacchetti: `db:migrate:local`, `db:seed:local` e riavvio.
- `formatNumber` (`packages/i18n/src/number.ts`) scrive i punteggi: 1.000 in italiano, 1,000 altrove.
- `answersMatch` (`packages/sdk/src/text.ts`) ignora articoli italiani e accenti.
- Contenuti: `curiosita-italiane`, `capodanno-nel-mondo`, `animali-fuori-di-testa`, `storie-incredibili`, `strano-ma-vero`, `cultura-generale`, `scarabocchi-di-capodanno`, `chi-potrebbe-a-capodanno`, `scarabocchi-assurdi`, `vita-da-italiani`, `chi-potrebbe-tra-amici`, `parole-di-casa`, `cibo-e-luoghi`; a tema ping pong, spenti in partenza, `chi-potrebbe-al-ping-pong`, `botta-secca-al-ping-pong`, `scarabocchi-da-ping-pong`.

## Disegni
La copia del disegno sul telefono sta in `localStorage` (ultimi 8), non più in `sessionStorage`: chi chiude la scheda e la riapre ritrova i tratti. Prima il foglio appariva vuoto mentre la stanza li conservava.

## Prova in casa
`pnpm prova` (`scripts/prova.mjs`) avvia il server, apre la porta 5173 alla rete locale, manda `localhost` all'indirizzo di rete, così il QR è valido, e aggiunge giocatori finti a ogni stanza. Non fa parte del gioco pubblicato e non cambia il minimo di 3 giocatori.

## Windows
`scripts/child-processes.mjs` avvia pnpm e chiude i processi nei test; `scripts/windows-coverage.mjs` prepara la copertura per `pnpm crap`. Serve `npm_config_script_shell` con il percorso di Git Bash. Le suite vanno lanciate con gli script pnpm e una alla volta: a PC carico alcuni test scadono.

## Test aggiunti
`e2e/browser/italian.spec.ts` (partita in 8 in italiano), `e2e/browser/eight-players.spec.ts` e il progetto `it` di `e2e:layout`.

### Robo e VIP
I giocatori finti si alzano se per 20 secondi non c'è nessuna persona collegata, o se uno di loro diventa VIP, e tornano quando un telefono rientra. I loro posti sono salvati in `apps/worker/.wrangler/prova-tables.json`, così ritrovano la stanza dopo un riavvio.

## Pause a fine round e voto «Avanti»
- Dopo l'ultima animazione di una rivelazione resta tempo per parlarne. Durate totali: Chi Potrebbe 40 s, Invenzioni Assurde 28, Che Roba È? 25, L'Impostore 18 (rivelazione) e 22-25 (risultato), Botta Secca e Frasi Rubate 22, Contaballe fino a 40, Passaschizzo 12, Si Salvi Chi Sa 12-14. Le animazioni non cambiano: in Contaballe le attese sono `truthHoldMs` e `standingsHoldMs`. La classifica finale non scade.
- Ogni giocatore ha «Avanti» sul telefono quando la rivelazione è arrivata in fondo (`nextAfterMs`). Il messaggio è `vote-next`; `RoomCore` passa oltre quando vota almeno metà dei giocatori collegati, arrotondata per eccesso. Chi si scollega non conta. I voti (`GameRuntime.nextVotes`, facoltativo) valgono solo per la fase in cui sono dati.
- «Salta questa parte», nel menu del VIP, passa ancora subito.
- I giocatori finti di `pnpm prova` votano solo dopo una persona.

## Finale, attese e icone
- **Podio** (`apps/web/src/screens/TvFinalScores.tsx`, `Podium`): «E la corona va a…» su una fascia nera al centro, 2º posto a sinistra e 3º a destra, poi la corona al centro. I tre posti sono riservati dall'inizio, così niente si sposta. Oltre due giocatori alla pari sullo stesso gradino, le facce diventano piccole. Tempi e suoni sono quelli di prima.
- **`MomentCard`** (`packages/ui/src/waiting`): la scheda a tutta altezza dei telefoni quando non c'è niente da toccare. La usano i nostri quattro giochi; `EyesOnTv` ha `fill` per lo stesso scopo.
- **`lineWidthFor`** (`packages/ui/src/doodle/DoodleView.tsx`): tiene il tratto di un disegno in proporzione alla sua grandezza.
- **Icone** dei nostri quattro giochi in `packages/ui/src/Icon.tsx`: fumetto con fulmine, lampadina, forbici, salvagente.
- **Copertina della TV** (`TvLanding.tsx`): il nome grande, otto personaggi in fila. `TvHeader` ha `showsBrand={false}` per non ripetere il nome in alto.
- **Duelli in due tempi** (`packages/ui/src/duel/DuelTv.tsx`, `castOf`): prima i voti, poi la carta che vince avanza e l'altra sbiadisce. I tempi sono quelli di prima.
- **Ritagli di Frasi Rubate** (`duel/Clippings.tsx`, acceso da `clipped` in `DuelStage`): ogni parola è un ritaglio. Di chi era lo dice `wordsBy`, che nella vista è `null` fino alla rivelazione e sulla TV compare insieme al vincitore.
- **Che Roba È?**: nella rivelazione il disegno resta grande; le misure sono in `reveal-layout.ts` e con più di cinque balle si stringono. La tabella non ha più il timbro «Balla» su ogni riga: serviva la larghezza.
- **Miniature negli investimenti:** `offers[].thumbnail` arriva al telefono solo finché quel giocatore deve scegliere. `games/pitch-night/src/thumbnail.ts` sfoltisce i punti del disegno per pesare meno sulla rete.
- **Minigiochi di Si Salvi Chi Sa:** tutti i disegni sono in `games/lifeboat/src/ui/art.tsx`. Forma e colore di un pesce si ricavano dalla sua posizione, quindi il server non manda niente in più.
- **Chi entra a partita iniziata:** i nostri quattro giochi non hanno una vista `Watch` per il telefono, quindi in `apps/web/src/games.tsx` hanno `hasWatch: false` e chi aspetta vede chi sta giocando. Se un gioco riceve una `Watch`, va tolto.

## Stanze salvate
`scripts/saved-rooms.test.ts` apre le stanze salvate dalle versioni già uscite. **Non usare `pnpm saved-rooms` in questo repository:** confronta con `origin/main`, che è il progetto originale, quindi riscrive gli esempi dei nostri quattro giochi invece di aggiungerne uno. Quando il test chiede un esempio nuovo: `OPG_SAVE_ROOMS=1 pnpm exec vitest run --project scripts scripts/saved-rooms.test.ts`, che aggiunge soltanto il file col numero seguente.

## Musica
`lobby.mp3` (attesa), `tension.mp3` (voto) e `fanfare.mp3` (corona, 2,9 secondi: la musica di attesa riparte dopo 3) sono originali e nascono da `node scripts/make-music.mjs`, che richiede ffmpeg. Le note sono nello script. Il giro è la zona `loopStartSec`–`loopEndSec` in `packages/ui/src/audio/credits.ts`: il file ha mezzo secondo in più ai lati, perché l'MP3 aggiunge silenzio ai bordi. Quando il nostro repository avrà un indirizzo, va messo in `assetUrl`.

## Tre giochi nostri
Con la TV o con i soli telefoni, da 3 a 8 giocatori. Superano la stessa suite di sicurezza degli altri.
- **Botta Secca** (`games/snap-back`): due spunti a testa, ogni spunto è un duello. Due giri, il secondo vale doppio.
- **Invenzioni Assurde** (`games/pitch-night`): si scrive un problema, si disegna l'invenzione per il problema di un altro e si vende quella di un terzo. Poi cinque gettoni a testa, mai sulla propria.
- **Frasi Rubate** (`games/stolen-words`): tre domande innocue, poi due scomode a cui si risponde solo con parole scritte dagli altri.
- I duelli dei due giochi stanno in `packages/sdk/src/duel.ts`; schermate comuni in `packages/ui/src/duel` e `waiting`.
- Prova in stanza vera, in otto: `e2e/browser/duels-and-pitches.spec.ts`.
- `useArrivals` vuole la lista della vista così com'è: una copia nuova a ogni disegno manda la TV in ciclo e la svuota.

## Solo telefoni
Nove giochi su dieci si possono fare senza TV (`noTv: true` nella `GameDefinition`). Resta escluso Si Salvi Chi Sa: pista, sabotaggi e minigiochi vivono sullo schermo comune. Senza TV ogni telefono riceve in `stage` la vista della TV, oltre alla propria; con la TV `stage` è `null`.
- **Duelli** (Botta Secca e Frasi Rubate): `packages/ui/src/duel/DuelPhoneStage.tsx`. Chi non vota legge frase e risposte; alla rivelazione prima i voti, poi vincitore, autori, punti e parole prestate, con gli stessi tempi della TV.
- **`PhoneProgress`** (stesso file): facce di chi ha finito e di chi manca, per le attese di tutti i giochi.
- **Invenzioni Assurde** (`ui/PhoneStage.tsx`): il disegno in vendita è su tutti i telefoni e si stringe sugli schermi bassi, così «Ho finito» resta sopra le reazioni.
- **Guai a Dirlo** (`ui/Stage.tsx`): squadre, conto del turno e parole uscite. La carta resta nascosta a chi indovina.
- **Contaballe** (`ui/PhoneStage.tsx`): riusa la colonna di `Watch.tsx`, con i punti e l'ultima balla in alto, poi la classifica. Il progetto originale lo teneva solo su TV perché la rivelazione rende di più guardata insieme, non per un limite tecnico.
- Le anteprime si chiamano «Phone (no-TV): …» e si creano con `noTvPreview`. `stage-coverage.test.tsx` ne pretende una per ogni fase. Partite vere: `e2e/browser/duels-and-pitches.spec.ts` e `no-tv.spec.ts`.

## Regole dei giochi

I testi stanno in `packages/i18n/src/{it,en}/rules.ts` (tre passi, punti, un consiglio) e si leggono con `gameRules(t, id)`. Sulla TV, `AboutPanel` in `TvGamePicker.tsx` mostra descrizione, tre passi e pacchetti accesi del gioco scelto. Sul telefono, `RulesProvider` e `RulesButton` (`packages/ui/src/rules.tsx`) mettono il «?» in ogni `PhoneStrip`, in attesa e nei comandi del VIP. La finestra vive nel provider: resta aperta se il gioco cambia fase. Un gioco nuovo va aggiunto a `rules.ts`, a `game-copy.ts` e a `RULES_GAME_IDS` in `apps/web/src/dev/screens.ts`.

Nella corsa finale di Si Salvi Chi Sa, `ui/Race.tsx` disegna un solo tratto di mare: boe che contano quanto manca, scialuppa in fondo, facce che si spostano quando esce la risposta.

## Si Salvi Chi Sa
`games/lifeboat`, solo con TV, 3–8 giocatori. Otto domande a quattro opzioni (cinque nella partita veloce): chi sbaglia cade in acqua, ma continua a rispondere per metà punti. Dopo ogni domanda con naufraghi c'è un minigioco per risalire. Alla fine si corre alla scialuppa.
- Sei minigiochi, uno per tipo a turno. Da soli contro il mare: conta i pesci, ripeti i segnali, trattieni il fiato. Contro chi è all'asciutto, che agisce con l'azione `sabotage`: cime (se ne taglia una), casse (due squali, e ognuna regge due persone), presa (si tiene il dito sul salvagente mentre gli altri mandano onde).
- Due minigiochi persi di fila e si diventa squali (`sharks`): si risponde per metà punti, si sabota e nella corsa si parte dal fondo. Uno squalo che risponde bene e raggiunge qualcuno lo morde: i due si scambiano di ruolo.
- Le battute del capitano sono in `games/lifeboat/src/ui/captain-lines.ts`, fuori dai dizionari: sono un mazzo intercambiabile. `mood` decide da quale si parte.
- La nave si inclina e l'acqua sale con le domande (`ui/Ship.tsx`); dal 60% del naufragio la musica passa da `tension` a `panic`, creata da `make-music.mjs`.
- Il tempo di «trattieni il fiato» e della presa è misurato sul telefono.
- Il VIP sceglie le domande nella stanza (`RoomOptions.topic`). «Strane» usa i pacchetti `facts` di Contaballe, con la stessa memoria delle frasi già viste; «Cultura generale» usa i pacchetti `trivia` in `packs/lifeboat`. La scelta passa da `GameDefinition.contentKindFor`.
- Test: regole, sfide, corsa e schermate in `games/lifeboat/src`; suite di sicurezza e stanza salvata come gli altri giochi. `e2e/browser/lifeboat.spec.ts` gioca due partite vere: in otto con le domande strane, in tre veloce con la cultura generale. I telefoni leggono dai messaggi della TV che cosa c'è sullo schermo (`e2e/browser/lifeboat.ts`).
- I pesci compaiono dopo 3 secondi di avviso (`SHOAL_LEAD_MS`), presi dai 24 della prova.
- La stanza mostra solo i primi tre premi: in `awards` i più rari vengono per primi.

## Guai a Dirlo
`games/tongue-tied`, con la TV o con i soli telefoni, 4–8 giocatori, due squadre estratte a sorte. A turno uno descrive a voce la parola che ha sul telefono; i compagni indovinano a voce, gli avversari vedono la stessa carta e premono «L'ha detta!» se sentono una parola vietata.

- Fasi: `ready` (25 s, parte con «Via!» o da sola), `talk` (60 s), `recap` (20 s, con «Avanti»). Quattro turni per squadra, due nella partita veloce. Al massimo 3 passi e 16 carte a turno.
- Punti: 200 per parola indovinata a tutta la squadra che parla, 200 per parola vietata a tutta l'altra. Arrivano nel riepilogo. Una squadra vince insieme: con più di tre vincitori il finale mostra il pari merito.
- **Segreti:** la carta in gioco sta solo nella vista di chi parla e degli avversari (`src/views.ts`). La TV mostra soltanto le parole già uscite.
- Ogni tocco porta turno e numero della carta: due tocchi sulla stessa carta contano una volta. Quando arriva una carta nuova i tasti restano spenti un istante (`ui/useSettled.ts`: mezzo secondo per chi parla, uno e mezzo per chi ascolta), così chi segnala in ritardo la parola di prima non boccia quella dopo.
- Chi deve parlare e si è scollegato viene sostituito da un compagno. Se viene espulso a turno iniziato, il turno si chiude e le parole valgono. Le squadre si pareggiano al turno dopo. Sotto i 4 giocatori la partita finisce.
- Niente musica mentre si parla: copre le voci. Restano il ticchettio finale e un suono per carta.
- Contenuti: tipo `forbidden-words` (parola fino a 24 caratteri, cinque vietate fino a 20, controllate da `scripts/pack-rules.mjs`). Pacchetti italiani in `packs/tongue-tied`: `guai-a-dirlo` (500 carte), `guai-a-dirlo-nostalgia` (80) e `guai-a-dirlo-piccante` (80, per adulti), gli ultimi due spenti in partenza. Una partita ne usa 80, una veloce 40. Quello inglese serve ai test. Nelle carte una parola vietata non ha la stessa radice di quella da indovinare: è già proibita dalle regole.
- Il nome del gioco da tavolo a cui si ispira è un marchio: non usarlo nel codice, nei testi o nei commit.
- Test: regole, partite con bot e schermate in `games/tongue-tied/src`; suite di sicurezza e stanza salvata come gli altri; partita vera in otto in `e2e/browser/duels-and-pitches.spec.ts`.

## Frasi già viste
La memoria vale per tutte le stanze: tabella `played_content` (migrazione `0004`), letta e scritta da `apps/worker/src/played.ts`. Una frase torna solo quando i pacchetti accesi non ne hanno abbastanza di nuove. Se la lettura fallisce, vale la memoria della singola stanza. È pensata per un solo gruppo: con più gruppi andrebbe divisa.

## Nome
«Tele-Voto!» è in `packages/i18n/src/*/join.ts` (`brand`), `apps/web/index.html`, nel manifest e in `keepsake-layout.ts`. Gli indirizzi e `og-image.png` sono ancora quelli originali: da cambiare alla pubblicazione.

## Smart TV meno recenti
Una TV tiene il browser con cui è uscita: le Samsung del 2020 hanno Chromium 69, del 2021 il 76, del 2022 l'85; le LG del 2022 l'87. Questi punti le fanno funzionare:
- `build.target` in `apps/web/vite.config.ts` traduce la sintassi recente.
- `apps/web/src/older-browsers.ts` aggiunge le funzioni che mancano (`globalThis`, `Object.fromEntries`, `at`, `Intl.Segmenter`, lo stile `inset` e altre). `main.tsx` lo esegue e solo dopo importa `start.tsx`: un import normale partirebbe troppo tardi e la pagina resterebbe bianca.
- Le righe delle tabelle «Le balle» usano la classe `opg-table-row`: `subgrid` dove esiste (Chromium 117), altrimenti le colonne fisse in `--opg-row-tracks`.

- `apps/web/src/flex-gaps.ts` mette i margini al posto di `gap` tra gli elementi flex, che arriva con Chromium 84.
- `atMostFull` (`packages/ui`) sostituisce `min(…px, 100%)`, che arriva con Chromium 79.
- In `packages/ui/src/fx/animate.ts` il primo e l'ultimo fotogramma indicano tutte le proprietà animate: prima di Chromium 84 l'animazione dà errore e la pagina resta bianca. Lo controlla un test.

- **HTTP/2 di Cloudflare.** Da dicembre 2026 alcuni server, compresi quelli di `*.televoto.workers.dev`, annunciano `SETTINGS_HEADER_TABLE_SIZE = 0`. I Chromium provati fino all'85 non si adeguano: la seconda richiesta sulla stessa connessione la chiude con `COMPRESSION_ERROR`, e la pagina resta bianca. Il 94 va bene. Per questo:
  - `pnpm build` produce anche `single-file.html` (`vite.single-file.config.ts`), con script, stili e font dentro. `routes.ts` la manda ai Chromium fino al 93.
  - `retry-fetch.ts` ripete le richieste cadute: creazione della stanza e suoni.
  - Il WebSocket usa una connessione a parte e non ne soffre. Ricaricare la pagina invece può fallire una volta: basta ricaricare di nuovo. Con Chromium 69 può fallire anche la prima apertura.
  - `.dev` impone HTTPS a tutti i browser, quindi non si può ripiegare su `http://`. Un dominio proprio lo permetterebbe.
  - In locale il difetto non si vede: va provato sul sito vero.

Provato con Chromium 69, 76, 85 e 94 veri: tutti i giochi partono senza errori. Su questi browser mancano alcune animazioni (`translate`, `scale` e `rotate` separati arrivano con Chromium 104).

## Entrare e rientrare dalla TV
- `JoinCorner.tsx` tiene QR e indirizzo anche nella scelta del gioco e nei risultati. Sparisce se la stanza è piena o chiusa. I controlli di impaginazione guardano solo le parole: se si sposta, il QR va guardato a occhio.
- `last-room.ts` ricorda l'ultima stanza ospitata da quello schermo. Se è ancora aperta, la pagina iniziale offre «Riprendi la stanza».

## Pacchetti piccanti
Cinque pacchetti con `rating: "adult"`, spenti finché il VIP non li accende: `botta-secca-piccante`, `chi-potrebbe-piccante`, `domande-piccanti`, `problemi-piccanti`, `guai-a-dirlo-piccante`. In 8 persone una partita usa 16 frasi in Botta Secca e Frasi Rubate, 10 in Chi Potrebbe, 24 in Invenzioni Assurde: ogni pacchetto ne ha per almeno due partite. Quello di Guai a Dirlo basta per una, o due veloci.
