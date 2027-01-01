// Sample Pitch Night screens for the dev gallery and the layout suite, all of them the worst case.
import type { Doodle } from "@opg/sdk";
import type { PreviewMoment } from "@opg/ui";
import { hostPreview, noTvPreview, phonePreview, PREVIEW_IDS, PREVIEW_NOW, PREVIEW_SETTLED, PREVIEW_TOTALS } from "@opg/ui/preview";
import { RESULT_MS, type InventionView, type Offer, type PitchHostView, type PitchPlayerView } from "../state";

/** As long as a problem gets, and wider than any we ship. */
export const STRESS_TEXT = "Il commendatore mormora mammamia ammirando sempre un mammut!";
const WIDE_NAME = "Mammutomobile Commendator MM";

const DOODLE: Doodle = {
  v: 1,
  s: [
    { c: 0, d: 400, g: 100, p: [200, 700, 120, -400, 200, -80, 160, 300, 60, 200] },
    { c: 1, d: 400, g: 100, p: [300, 300, 80, 60, 90, -50, 100, 40] },
  ],
};

const ID = "pitch-night";
const HOST: PitchHostView = {
  phase: "problem", playerIds: PREVIEW_IDS, doneIds: ["p0", "p3", "p4"], pitchNumber: 0, pitchCount: 0, presenterId: null, totals: PREVIEW_TOTALS, inventions: [],
};

function invention(slot: number, over: Partial<InventionView> = {}): InventionView {
  return { slot, problem: STRESS_TEXT, name: slot === 7 ? "" : WIDE_NAME, doodle: DOODLE, presenterId: `p${(slot + 1) % 8}`, inventorId: null, funding: null, ...over };
}

const ALL = PREVIEW_IDS.map((_, slot) => invention(slot));

/** The results with these coins on each invention, the most first. */
function resultWith(tokens: readonly number[]): PitchHostView {
  const inventions = tokens.map((count, slot) => invention(slot, { inventorId: `p${slot}`, funding: { tokens: count, backers: {} } }));
  return { ...HOST, phase: "result", doneIds: [], pitchCount: 8, inventions };
}

const RESULT = resultWith([14, 9, 6, 5, 3, 2, 1, 0]);

const PHONE: PitchPlayerView = {
  phase: "problem", playerIds: PREVIEW_IDS, doneIds: ["p0"], pitchNumber: 0, pitchCount: 0, presenterId: null, totals: PREVIEW_TOTALS,
  suggestions: [STRESS_TEXT, "Un mammut mangia sempre le mie camicie migliori di domenica", "La mamma del commendatore telefona sempre a mezzanotte"],
  myProblem: null, task: null, isPresenter: false, onStage: null, offers: [], myInvestment: null, myPoints: null,
};
const TASK = { problem: STRESS_TEXT, problemBy: "p2", name: WIDE_NAME, strokeCount: 0, done: false };
const DRAWING: PitchPlayerView = { ...PHONE, phase: "draw", suggestions: [], task: TASK };
const ON_STAGE = { problem: STRESS_TEXT, name: WIDE_NAME, isMine: false };
const PITCHING: PitchPlayerView = { ...PHONE, phase: "pitch", suggestions: [], pitchNumber: 8, pitchCount: 8, presenterId: "p1", onStage: ON_STAGE };

function offersWith(tokens: number | null, thumbnail: Doodle | null = null): Offer[] {
  return PREVIEW_IDS.map((_, slot) => ({ slot, problem: STRESS_TEXT, name: slot === 7 ? "" : WIDE_NAME, isMine: slot === 0, thumbnail, tokens }));
}

const INVESTING: PitchPlayerView = { ...PHONE, phase: "invest", suggestions: [], pitchCount: 8, offers: offersWith(null, DOODLE) };
const EARNED: PitchPlayerView = { ...INVESTING, phase: "result", offers: offersWith(1), myInvestment: [0, 5, 0, 0, 0, 0, 0, 0], myPoints: 3300 };

const still = (view: PitchHostView | PitchPlayerView) => ({ id: ID, canReact: false, view });
const settled = (view: PitchHostView | PitchPlayerView) => ({ id: ID, canReact: true, view, deadline: PREVIEW_SETTLED });
const pitched = (over: Partial<InventionView>, presenterId: string | null) =>
  settled({ ...HOST, phase: "pitch", doneIds: [], pitchNumber: 8, pitchCount: 8, presenterId, inventions: [invention(0, over)] });
const ADD = { press: "button[aria-label]:last-child:not(:disabled)" };
const JUST_BEGUN = PREVIEW_NOW + RESULT_MS - 500;

const pitchHost = (presenterId: string | null): PitchHostView => ({ ...HOST, phase: "pitch", doneIds: [], pitchNumber: 8, pitchCount: 8, presenterId, inventions: [invention(0)] });

/** The same phones with no TV in the room. */
const NO_TV = [
  noTvPreview(phonePreview("problem sent", "p0", still({ ...PHONE, myProblem: STRESS_TEXT })), HOST),
  noTvPreview(phonePreview("drawing handed in", "p0", still({ ...DRAWING, task: { ...TASK, done: true } })), { ...HOST, phase: "draw" }),
  noTvPreview(phonePreview("selling", "p1", settled({ ...PITCHING, isPresenter: true })), pitchHost("p1")),
  noTvPreview(phonePreview("pitch of my own invention", "p0", settled({ ...PITCHING, onStage: { ...ON_STAGE, isMine: true } })), pitchHost("p1")),
  noTvPreview(phonePreview("pitch, nobody to sell it", "p4", settled({ ...PITCHING, presenterId: null })), pitchHost(null)),
  noTvPreview(phonePreview("invested", "p4", still({ ...INVESTING, myInvestment: [0, 5, 0, 0, 0, 0, 0, 0] })), { ...HOST, phase: "invest", pitchCount: 8, inventions: ALL }),
  noTvPreview(phonePreview("result", "p0", settled(EARNED)), RESULT),
  noTvPreview(phonePreview("result, coming up", "p2", { ...settled(EARNED), deadline: JUST_BEGUN }), RESULT),
];

export const pitchNightPreviews = [
  hostPreview("problems", still(HOST)),
  hostPreview("workshop", still({ ...HOST, phase: "draw" })),
  hostPreview("pitch", pitched({}, "p1")),
  hostPreview("pitch, no name and nobody to sell it", pitched({ name: "" }, null)),
  hostPreview("market", still({ ...HOST, phase: "invest", pitchCount: 8, inventions: ALL })),
  hostPreview("result", settled(RESULT)),
  hostPreview("result, a shared top", settled(resultWith([10, 10, 6, 5, 4, 3, 2, 0]))),
  hostPreview("result, nothing invested", settled(resultWith([0, 0, 0]))),
  hostPreview("result, coming up", { ...settled(RESULT), deadline: JUST_BEGUN }),
  phonePreview("problem", "p1", still(PHONE)),
  phonePreview("problem sent", "p0", still({ ...PHONE, myProblem: STRESS_TEXT })),
  phonePreview("drawing, blank pad", "p1", still(DRAWING)),
  phonePreview("drawing", "p3", still({ ...DRAWING, task: { ...TASK, strokeCount: 2 } })),
  phonePreview("drawing handed in", "p0", still({ ...DRAWING, task: { ...TASK, done: true } })),
  phonePreview("selling", "p1", settled({ ...PITCHING, isPresenter: true })),
  phonePreview("selling, no name", "p1", settled({ ...PITCHING, isPresenter: true, onStage: { ...ON_STAGE, name: "" } })),
  phonePreview("pitch of my own invention", "p0", settled({ ...PITCHING, onStage: { ...ON_STAGE, isMine: true } })),
  phonePreview("pitch, listening", "p4", settled(PITCHING)),
  phonePreview("investing", "p0", still(INVESTING)),
  { ...phonePreview("investing, one coin left", "p0", still(INVESTING)), steps: [ADD, ADD, ADD, ADD] },
  phonePreview("invested", "p4", still({ ...INVESTING, myInvestment: [0, 5, 0, 0, 0, 0, 0, 0] })),
  phonePreview("result", "p0", settled(EARNED)),
  phonePreview("result, no points", "p1", settled({ ...EARNED, offers: offersWith(0), myPoints: 0 })),
  phonePreview("result, nothing of mine on show", "p3", settled({ ...EARNED, offers: offersWith(2).filter(({ isMine }) => !isMine), myPoints: 100 })),
  phonePreview("result, my invention had no name", "p0", settled({ ...EARNED, offers: offersWith(2).map((offer) => Object.assign(offer, { name: "" })) })),
  phonePreview("result, coming up", "p2", { ...settled(EARNED), deadline: JUST_BEGUN }),
  ...NO_TV,
];

export const pitchNightMoments: PreviewMoment[] = [
  { host: "Host: result", chip: "result", durationMs: RESULT_MS, phones: ["Phone: result", "Phone: result, no points"], noTvPhones: ["Phone (no-TV): result"] },
];
