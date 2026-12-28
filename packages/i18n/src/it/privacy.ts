import type { Dictionary } from "../dictionary";

export const privacy: Dictionary["privacy"] = {
  accountTitle: "Nessun account, nessun profilo",
  accountBody:
    "Scrivi un soprannome e scegli un disegno. Tutto qui. Non chiediamo mai email o password.",
  cookiesTitle: "Niente cookie, niente tracker pubblicitari",
  cookiesBody:
    "Non usiamo né gli uni né gli altri. Le visite le conta Cloudflare Web Analytics, senza cookie.",
  statsTitle: "Statistiche di gioco anonime",
  statsBody:
    "Contiamo partite iniziate e finite, persone, durata e, più o meno, tempo di server usato. Nessun nome, nessun dato personale.",
  roomTextTitle: "Si vede solo nella tua stanza",
  roomTextBody:
    "Risposte e disegni restano fino a fine partita. Nomi, avatar e punteggi, fino a circa due ore dopo l'uscita dell'ultimo dispositivo. I backup di Cloudflare possono durare 30 giorni in più.",
  rateLimitsTitle: "Codici stanza e limiti di richieste",
  rateLimitsBody:
    "Quando si crea una stanza e quando qualcuno entra, contiamo per poco tempo le richieste per indirizzo IP, per evitare abusi.",
  questionsTitle: "Domande o correzioni",
  questionsBody: "Il codice è open source. Per domande sulla privacy, apri pure una issue su GitHub.",
};
