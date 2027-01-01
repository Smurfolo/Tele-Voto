// Sample Stolen Words screens for the dev gallery and the layout suite, all of them the worst case.
import type { DuelView, MyDuel } from "@opg/sdk";
import { duelPreviews, duelScreens, hostPreview, noTvPreview, phonePreview, PREVIEW_IDS, PREVIEW_TOTALS } from "@opg/ui/preview";
import type { StolenHostView, StolenPlayerView } from "../state";

/** As long as a prompt gets, and wider than any we ship. */
export const STRESS_TEXT = "Come mai la mamma del commendatore mormora sempre mammamia ammirando il mammut?";

const WIDE_ANSWER = "Mamma commendatore mammut sempre senza mia nonna ammirando il mommento immenso di mammamia";

/** A full board: the most words a phone deals, long ones among them. */
const WORDS = [
  "mammut", "commendatore", "immediatamente", "cammello", "grammatica", "sommergibile", "mamma", "ombrellone", "pizza", "domenica", "nonna", "gatto",
  "frigorifero", "sempre", "montagna", "camminando", "lampadina", "tramonto", "cassetto", "vicino", "treno", "formaggio", "telecomando", "autobus",
  "il", "la", "un", "di", "con", "senza", "ma", "non", "che", "quando",
];

const ID = "stolen-words";
const HOST: StolenHostView = {
  phase: "collect", roundNumber: 1, roundCount: 2, pointsMultiplier: 1, playerIds: PREVIEW_IDS, doneIds: ["p0", "p3", "p4"], totals: PREVIEW_TOTALS, duel: null,
};
const TASK = { duel: 0, prompt: STRESS_TEXT, words: WORDS, answer: null };
const PHONE: StolenPlayerView = {
  ...HOST,
  openers: [0, 1, 2].map((opener) => ({ opener, question: STRESS_TEXT, reply: null })),
  tasks: [],
  mine: null,
  myPoints: null,
};
const COMPOSING: StolenPlayerView = { ...PHONE, phase: "compose", openers: [], tasks: [TASK, { ...TASK, duel: 1 }] };

/** Every third word is a small one, which nobody lent. */
function lentBy(answer: string | null): (string | null)[] {
  return (answer ?? "").split(" ").map((_, word) => (word % 3 === 2 ? null : `p${2 + (word % 6)}`));
}

function hostView(duel: DuelView): StolenHostView {
  const isOut = duel.reveal !== null;
  const shown: DuelView = isOut ? { ...duel, wordsBy: [lentBy(duel.answers[0]), lentBy(duel.answers[1])] } : duel;
  return { ...HOST, phase: isOut ? "reveal" : "vote", roundNumber: 2, pointsMultiplier: 2, doneIds: [], duel: shown };
}

function playerView(duel: DuelView, mine: MyDuel): StolenPlayerView {
  return { ...hostView(duel), openers: [], tasks: [], mine, myPoints: duel.reveal === null ? null : 0 };
}

const TAPPED = ["commendatore", "immediatamente", "sommergibile"].map((text) => ({ press: "fieldset button", text }));

const COMPOSE_HOST: StolenHostView = { ...HOST, phase: "compose" };
const COLLECT = phonePreview("collect", "p1", { id: ID, canReact: false, view: PHONE });
const COMPOSE = phonePreview("compose", "p1", { id: ID, canReact: false, view: COMPOSING });

export const stolenWordsPreviews = [
  hostPreview("collect", { id: ID, canReact: false, view: HOST }),
  hostPreview("compose", { id: ID, canReact: false, view: COMPOSE_HOST }),
  COLLECT,
  phonePreview("collect, all sent", "p0", { id: ID, canReact: false, view: { ...PHONE, openers: [0, 1, 2].map((opener) => ({ opener, question: STRESS_TEXT, reply: "Sì" })) } }),
  COMPOSE,
  noTvPreview(COLLECT, HOST),
  noTvPreview(COMPOSE, COMPOSE_HOST),
  { ...phonePreview("compose, words picked", "p1", { id: ID, canReact: false, view: COMPOSING }), steps: TAPPED },
  ...duelScreens(ID, duelPreviews(STRESS_TEXT, [WIDE_ANSWER, WIDE_ANSWER.slice(0, 80)], ["p2", "p3", "p4", "p5", "p6", "p7"]), hostView, playerView),
];

export { duelMoments as stolenWordsMoments } from "@opg/ui/preview";
