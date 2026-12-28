import type { Dictionary } from "../dictionary";

export const kit: Dictionary["kit"] = {
  timer: {
    noTimer: "Senza timer",
    left: "Tempo rimasto {time}",
    leftAlmostOut: "Tempo rimasto {time}, sta per finire",
    finalStageAnnounce: "Il tempo sta per finire",
  },
  switch: {
    on: "Sì",
    off: "No",
  },
  sound: {
    on: "Audio attivo",
    off: "Audio spento",
    tapForSound: "Tocca per l'audio",
  },
  fullScreen: "Schermo intero",
  room: "Stanza",
  roomCode: "Stanza {code}",
  eyesOnTv: {
    screen: "Occhi sulla TV",
    room: "Occhi sul gruppo",
  },
  reactions: {
    group: "Reazioni",
    haha: "Ahah",
    whoa: "Uau",
    clap: "Clap",
    sus: "Mah",
  },
  finalRound: {
    last: "Ultimo giro!",
    several: "Ultimi giri!",
    pointsDoubled: "Tutti i punti valgono doppio.",
  },
  playerAvatarAlt: "Avatar di {name}",
  crowns: { one: "1 corona", two: "{count} corone", other: "{count} corone" },
  doodle: {
    full: "Il foglio è pieno. Annulla un tratto per continuare.",
    undo: "Annulla",
    clear: "Cancella",
    confirmClear: "Cancellare il disegno? Tocca ancora per confermare",
    tapAgainToClear: "Tocca ancora per cancellare",
    ariaLabel: "Il tuo disegno per {prompt}: finora {strokes}",
    strokes: { one: "1 tratto", two: "{count} tratti", other: "{count} tratti" },
    penColorGroup: "Colore della penna",
    pen: "Penna: {name}",
    penSelected: "Penna: {name}, in uso",
    inkFallback: "Inchiostro {n}",
    keyboardInstructions:
      "Usa le frecce per muovere la penna. Premi spazio o invio per appoggiarla o sollevarla. Premi esc per annullare una linea non finita.",
    keyboardDrawing: "Stai tracciando una linea. Premi spazio o invio per sollevare la penna.",
  },
  keepsake: {
    save: "Salva",
    saving: "Salvo…",
    done: "Fatto",
    failed: "Non riuscito. Riprova",
  },
  ink: {
    ink: "Nero",
    red: "Rosso",
    blue: "Blu",
    green: "Verde",
    orange: "Arancione",
    purple: "Viola",
  },
};
