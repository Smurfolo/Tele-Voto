// Sample Snap Back screens for the dev gallery and the layout suite, all of them the worst case.
import type { DuelView, MyDuel } from "@opg/sdk";
import { duelPreviews, duelScreens, hostPreview, phonePreview, PREVIEW_IDS, PREVIEW_TOTALS } from "@opg/ui/preview";
import type { SnapHostView, SnapPlayerView } from "../state";

/** As long as a prompt gets, and wider than any we ship. */
export const STRESS_TEXT = "Come mai la mamma del commendatore mormora sempre mammamia ammirando il mammut?";

const WIDE_ANSWER = "Mamma mia, il commendatore ha mangiato tutto il mammut";

const ID = "snap-back";
const HOST: SnapHostView = {
  phase: "write", roundNumber: 1, roundCount: 2, pointsMultiplier: 1, playerIds: PREVIEW_IDS, doneIds: ["p0", "p3", "p4"], totals: PREVIEW_TOTALS, duel: null,
};
const PHONE: SnapPlayerView = {
  ...HOST, tasks: [{ duel: 0, prompt: STRESS_TEXT, answer: null }, { duel: 1, prompt: STRESS_TEXT, answer: null }], mine: null, myPoints: null,
};

function hostView(duel: DuelView): SnapHostView {
  return { ...HOST, phase: duel.reveal === null ? "vote" : "reveal", roundNumber: 2, pointsMultiplier: 2, doneIds: [], duel };
}

function playerView(duel: DuelView, mine: MyDuel): SnapPlayerView {
  return { ...hostView(duel), tasks: [], mine, myPoints: duel.reveal === null ? null : 0 };
}

export const snapBackPreviews = [
  hostPreview("write", { id: ID, canReact: false, view: HOST }),
  phonePreview("write", "p1", { id: ID, canReact: false, view: PHONE }),
  phonePreview("write, all sent", "p0", { id: ID, canReact: false, view: { ...PHONE, tasks: [0, 1].map((duel) => ({ duel, prompt: STRESS_TEXT, answer: WIDE_ANSWER })) } }),
  ...duelScreens(ID, duelPreviews(STRESS_TEXT, [WIDE_ANSWER, "Il commendatore mammone ammira ammutolito la sua mamma"], []), hostView, playerView),
];

export { duelMoments as snapBackMoments } from "@opg/ui/preview";
