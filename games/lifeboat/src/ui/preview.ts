// Sample Lifeboat screens for the dev gallery and the layout suite, all of them the worst case.
import type { PreviewMoment, PreviewStep } from "@opg/ui";
import { hostPreview, phonePreview, PREVIEW_IDS, PREVIEW_NOW, PREVIEW_TOTALS } from "@opg/ui/preview";
import { REVEAL_MS, SHOAL_LEAD_MS, SHOAL_SHOWN_MS, type Fish, type LifeboatHostView, type LifeboatPlayerView } from "../state";
import { phoneChallenge } from "../views";

/** Wider than any question we ship: the odd ones come from Contaballe's packs. */
export const STRESS_TEXT =
  "Mamma mia, nel mese di marzo del 1897 il commendatore mammone ammirava ammutolito il mammut della mamma, che ammucchiava sommessamente ____ e gommose.";

const WIDE = "Mammut ammaccati e commendatori mammoni";
const OPTIONS = [WIDE, "Commendatori mammoni e mammut ammaccati", "Mamme ammaccate e mammut commendatori", "Mammoni"];
const ID = "lifeboat";
const PICKS = Object.fromEntries(PREVIEW_IDS.map((id, index) => [id, index % 3]));
const FISH: Fish[] = Array.from({ length: 37 }, (_, index) => {
  const size = 4 + (index % 4);
  return { x: (index % 10) * 10 + ((index * 5) % (11 - size)), y: Math.floor(index / 10) * 20 + ((index * 7) % Math.floor(21 - size * 2.7)), size, left: index % 3 === 0 };
});

const HOST: LifeboatHostView = {
  phase: "question", isRace: false, questionNumber: 7, questionCount: 8, questionIndex: 6, prompt: STRESS_TEXT, options: OPTIONS, correct: null, source: null,
  picks: null, doneIds: ["p0", "p3"], playerIds: PREVIEW_IDS, overboard: ["p5", "p6", "p7"], fallen: [], steps: {}, goal: 5, sharks: [], turned: [], bites: [], waves: 0, saboteurs: [], mood: 0, attempts: null, target: null,
  rescued: [], saved: [], totals: PREVIEW_TOTALS, challenge: null,
};
const REVEAL: LifeboatHostView = { ...HOST, phase: "reveal", correct: 0, source: "Storia dei mammut in Emilia-Romagna", picks: PICKS, doneIds: [], fallen: ["p1", "p2", "p4"], overboard: ["p1", "p2", "p4", "p5", "p7"] };
const RACE: LifeboatHostView = { ...HOST, overboard: [], sharks: ["p5", "p7"], isRace: true, questionNumber: 3, questionCount: 5, questionIndex: 10, steps: Object.fromEntries(PREVIEW_IDS.map((id) => [id, 2])) };
const SWIM: LifeboatHostView = { ...REVEAL, phase: "challenge", fallen: [], doneIds: ["p1"] };
const RESCUE: LifeboatHostView = { ...SWIM, phase: "rescue", doneIds: [], overboard: ["p4", "p7"], rescued: ["p1", "p2", "p5"] };
const SHARKS: LifeboatHostView = { ...RESCUE, overboard: ["p4"], turned: ["p7"], sharks: ["p7"], rescued: ["p1", "p2", "p5"], saboteurs: ["p0", "p3", "p6"] };
const BOAT: LifeboatHostView = { ...RACE, phase: "boat", doneIds: [], saved: ["p0", "p3"] };

const shoal = { type: "shoal" as const, startedAt: PREVIEW_NOW, fish: FISH };
const signals = { type: "signals" as const, startedAt: PREVIEW_NOW, sequence: [0, 1, 1, 2, 3, 0] };
const ropes = { type: "ropes" as const, startedAt: PREVIEW_NOW, traps: [1] };
const crates = { type: "crates" as const, startedAt: PREVIEW_NOW, traps: [1, 4] };
const steady = { type: "steady" as const, startedAt: PREVIEW_NOW };
const breath = { type: "breath" as const, startedAt: PREVIEW_NOW, targetMs: 10_000 };

const RESCUES: { name: string; view: LifeboatHostView }[] = [
  { name: "shoal", view: { ...RESCUE, challenge: shoal, target: [37], attempts: { p1: [36], p2: [38], p4: [999], p5: [37] } } },
  { name: "signals", view: { ...RESCUE, challenge: signals, target: signals.sequence, attempts: { p1: signals.sequence, p2: [0, 1, 1, 2, 3, 3], p4: [3, 3, 3, 3, 3, 3], p5: signals.sequence } } },
  { name: "breath", view: { ...RESCUE, challenge: breath, target: [10_000], attempts: { p1: [9900], p2: [10_300], p4: [2100], p5: [10_100] } } },
  { name: "ropes", view: { ...SHARKS, challenge: ropes, target: [1], attempts: { p1: [0], p2: [0], p4: [1], p5: [2], p7: [1] } } },
  { name: "crates", view: { ...SHARKS, challenge: crates, target: [1, 4], attempts: { p1: [0], p2: [0], p4: [4], p5: [2], p7: [1] } } },
  { name: "steady", view: { ...SHARKS, challenge: steady, waves: 9, target: [10_000], attempts: { p1: [9900], p2: [8300], p4: [2100], p5: [7100] } } },
];

function tv(label: string, view: LifeboatHostView, canReact = false) {
  return hostPreview(label, { id: ID, canReact, view });
}

function phone(label: string, you: string, host: LifeboatHostView, over: Partial<LifeboatPlayerView> = {}) {
  const { challenge, ...base } = host;
  const view: LifeboatPlayerView = {
    ...base,
    challenge: phoneChallenge(challenge),
    myPick: null, myAttempt: null, mySabotages: 0, isOverboard: host.overboard.includes(you), myPoints: null, ...over,
  };
  return phonePreview(label, you, { id: ID, canReact: view.myPoints !== null, view });
}

/** The breath is the one button that says what it does; the "?" above it is only labelled. */
const UNDER_WATER: readonly PreviewStep[] = [{ press: "button:not([aria-label])" }];

export const lifeboatPreviews = [
  tv("question", HOST),
  tv("question, race", RACE),
  tv("reveal", REVEAL, true),
  tv("reveal, nobody fell", { ...REVEAL, fallen: [] }, true),
  tv("question, sharks about", { ...HOST, sharks: ["p5", "p7"], overboard: ["p6"] }),
  tv("reveal, one fell", { ...REVEAL, picks: { ...PICKS, p1: 0, p2: 0, p4: 0 }, fallen: ["p1"] }, true),
  tv("reveal, bite", { ...RACE, phase: "reveal", correct: 0, source: REVEAL.source, picks: PICKS, doneIds: [], sharks: ["p2", "p7"], bites: [{ shark: "p5", prey: "p2" }] }, true),
  tv("reveal, race", { ...RACE, phase: "reveal", correct: 0, source: REVEAL.source, picks: PICKS, doneIds: [] }, true),
  tv("challenge, shoal, get ready", { ...SWIM, challenge: shoal }),
  tv("challenge, shoal", { ...SWIM, challenge: { ...shoal, startedAt: PREVIEW_NOW - SHOAL_LEAD_MS - 1000 } }),
  tv("challenge, shoal gone", { ...SWIM, challenge: { ...shoal, startedAt: PREVIEW_NOW - SHOAL_LEAD_MS - SHOAL_SHOWN_MS - 1000 } }),
  tv("challenge, signals, get ready", { ...SWIM, challenge: signals }),
  tv("challenge, signals", { ...SWIM, challenge: { ...signals, startedAt: PREVIEW_NOW - 2600 } }),
  tv("challenge, signals over", { ...SWIM, challenge: { ...signals, startedAt: PREVIEW_NOW - 9000 } }),
  tv("challenge, ropes", { ...SWIM, sharks: ["p6"], challenge: { ...ropes, traps: [] } }),
  tv("challenge, crates", { ...SWIM, sharks: ["p6"], challenge: { ...crates, traps: [] } }),
  tv("challenge, steady", { ...SWIM, waves: 9, challenge: steady }),
  tv("challenge, breath, alone", { ...SWIM, overboard: ["p7"], challenge: breath }),
  ...RESCUES.map(({ name, view }) => tv(`rescue, ${name}`, view, true)),
  tv("boat", BOAT, true),
  phone("question", "p1", HOST),
  phone("question, locked", "p0", HOST, { myPick: 1 }),
  phone("reveal, right", "p0", REVEAL, { myPick: 0, myPoints: 100 }),
  phone("reveal, fell in", "p1", REVEAL, { myPick: 1, myPoints: 0 }),
  phone("reveal, no answer", "p7", REVEAL, { myPoints: 0 }),
  phone("reveal, race", "p0", { ...RACE, phase: "reveal", correct: 0 }, { myPick: 0, myPoints: 100 }),
  phone("reveal, race, nearly there", "p0", { ...RACE, phase: "reveal", correct: 0, steps: { ...RACE.steps, p0: 4 } }, { myPick: 0, myPoints: 100 }),
  phone("challenge, dry", "p0", { ...SWIM, challenge: shoal }),
  phone("challenge, sent", "p1", { ...SWIM, challenge: shoal }, { myAttempt: [30] }),
  phone("challenge, shoal", "p7", { ...SWIM, challenge: shoal }),
  phone("challenge, signals", "p7", { ...SWIM, challenge: signals }),
  phone("challenge, breath", "p7", { ...SWIM, challenge: breath }),
  { ...phone("challenge, breath, under water", "p7", { ...SWIM, challenge: breath }), steps: UNDER_WATER },
  phone("challenge, ropes", "p7", { ...SWIM, challenge: ropes }),
  phone("challenge, cut a rope", "p0", { ...SWIM, challenge: ropes }),
  phone("challenge, rope cut", "p0", { ...SWIM, challenge: ropes }, { mySabotages: 1 }),
  phone("challenge, crates", "p7", { ...SWIM, challenge: crates }),
  phone("challenge, hide a shark", "p0", { ...SWIM, challenge: crates }),
  phone("challenge, steady", "p7", { ...SWIM, waves: 9, challenge: steady }),
  phone("challenge, waves", "p0", { ...SWIM, waves: 9, challenge: steady }, { mySabotages: 1 }),
  phone("rescue, turned into a shark", "p7", { ...SHARKS, challenge: ropes, target: [1] }, { myPoints: 0 }),
  phone("rescue, sabotage worked", "p0", { ...SHARKS, challenge: ropes, target: [1] }, { myPoints: 50 }),
  phone("rescue, shark watching", "p7", { ...SHARKS, turned: [], challenge: shoal, target: [37] }, { myPoints: 0 }),
  phone("reveal, shark in the race", "p7", { ...RACE, phase: "reveal", correct: 0 }, { myPick: 1, myPoints: 0 }),
  phone("reveal, bitten", "p2", { ...RACE, phase: "reveal", correct: 0, sharks: ["p2", "p7"], bites: [{ shark: "p5", prey: "p2" }] }, { myPick: 1, myPoints: 0 }),
  phone("reveal, bit someone", "p5", { ...RACE, phase: "reveal", correct: 0, sharks: ["p2", "p7"], bites: [{ shark: "p5", prey: "p2" }] }, { myPick: 0, myPoints: 200 }),
  phone("rescue, back aboard", "p1", RESCUES[0]?.view ?? RESCUE, { myPoints: 50 }),
  phone("rescue, still in", "p7", RESCUES[0]?.view ?? RESCUE, { myPoints: 0 }),
  phone("rescue, dry", "p0", RESCUES[0]?.view ?? RESCUE, { myPoints: 0 }),
  phone("boat, saved", "p0", BOAT, { myPoints: 500 }),
  phone("boat, swims home", "p7", BOAT, { myPoints: 0 }),
];

export const lifeboatMoments: PreviewMoment[] = [
  { host: "Host: reveal", chip: "reveal", durationMs: REVEAL_MS, phones: ["Phone: reveal, right", "Phone: reveal, fell in"], noTvPhones: [] },
];
