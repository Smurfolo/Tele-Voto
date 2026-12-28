import type { Dictionary } from "../dictionary";

export const common: Dictionary["common"] = {
  languageLabel: "Lingua",
  documentTitle: "Tele-Voto! party game per TV e telefoni",
  someone: "Qualcuno",
  errorRoomFull: "Quella stanza è piena.",
  errorRoomLocked: "Quella stanza è chiusa.",
  errorNameTaken: "Quel nome è già preso. Provane un altro.",
  errorNameInvalid: "Il nome va da 1 a {max} caratteri.",
  errorNotEnoughPlayers: "Siete ancora in pochi.",
  errorTooManyPlayers: "Siete in troppi per questo gioco.",
  errorNotEnoughPrompts: "Non ci sono abbastanza spunti per quanti siete. Prova ad attivare un altro pacchetto.",
  errorInvalidAction: "Non ha funzionato. Controlla il gioco e i pacchetti.",
  errorGeneric: "Qualcosa è andato storto. Riprova.",
  errorNoLanguagePacks: "Quel gioco è in un'altra lingua. Scegline uno nella lingua di questa stanza, o apri una stanza nella sua.",
  listAndTwo: "{a} e {b}",
  listAndLast: "{list} e {last}",
  listOrTwo: "{a} o {b}",
  listOrLast: "{list} o {last}",
  // Feminine, because every sentence that takes a place says "{place} posizione". "Posto"
  // would need "al 3º" but "all'8º".
  place: {
    first: "1ª",
    second: "2ª",
    third: "3ª",
    fourth: "4ª",
    fifth: "5ª",
    sixth: "6ª",
    seventh: "7ª",
    eighth: "8ª",
    other: "{rank}ª",
  },
};
