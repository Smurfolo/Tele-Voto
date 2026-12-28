// Lifeboat: pure, deterministic GameDefinition. No I/O, no Date.now, no Math.random.
import { z, type ZodType } from "zod";
import { addPoints, everyoneDone, graceDeadline, inputMs, isQuick, revealMs, topAward, withoutKey } from "@opg/sdk";
import type { FactContent, GameContext, GameDefinition, PhaseWait, Rng, TriviaContent } from "@opg/sdk";
import type { Award, PlayerId, RoomOptions } from "@opg/protocol";
import { challengeOrder, isSpotChallenge, makeChallenge, rescuedBy, saboteursOf, withTraps } from "./challenges";
import {
  BITE_POINTS, BOAT_MS, CHALLENGE_MS, DECK_POINTS, isReactPhase, LIFEBOAT_MAX_PLAYERS, LIFEBOAT_MIN_PLAYERS,
  LIFEBOAT_MINUTES, LIFEBOAT_QUICK_MINUTES, MAX_HOLD_MS, MISSES_TO_SHARK, OPTIONS_PER_QUESTION, QUESTION_MS, QUICK_RACE_GOAL,
  QUICK_RACE_QUESTIONS, QUICK_SEA_QUESTIONS, RACE_GOAL, RACE_QUESTIONS, RACE_STARTS, RESCUE_MS, RESCUE_POINTS, REVEAL_LANDED_MS,
  REVEAL_MS, SABOTAGE_POINTS, SAVED_POINTS, SEA_QUESTIONS, SEQUENCE_LENGTH, SIGNAL_COUNT, SPOT_COUNTS, STEADY_MS, WATER_POINTS, WAVES_EACH,
  type Bite, type Challenge, type LifeboatAction, type LifeboatHostView, type LifeboatPlayerView, type LifeboatState, type PlayerTally, type QuizQuestion,
} from "./state";
import { buildHostView, buildPlayerView } from "./views";

export * from "./state";

type QuizContent = FactContent | TriviaContent;
type Ctx = GameContext<QuizContent>;

function raceQuestions(options: RoomOptions | undefined): number {
  return isQuick(options) ? QUICK_RACE_QUESTIONS : RACE_QUESTIONS;
}

function itemsNeeded(_playerCount: number, options?: RoomOptions): number {
  return raceQuestions(options) + (isQuick(options) ? QUICK_SEA_QUESTIONS : SEA_QUESTIONS);
}

// ---------- Setup ----------

function makeQuestion(item: QuizContent["items"][number], rng: Rng): QuizQuestion {
  const wrong = rng.shuffle(item.decoys).slice(0, OPTIONS_PER_QUESTION - 1);
  const options = rng.shuffle([item.answer, ...wrong]);
  return { id: item.id, prompt: item.prompt, options, correct: options.indexOf(item.answer), source: item.source.title };
}

function forEach<T>(playerIds: readonly PlayerId[], make: (id: PlayerId) => T): Record<PlayerId, T> {
  return Object.fromEntries(playerIds.map((id) => [id, make(id)]));
}

export function setup(ctx: Ctx): LifeboatState {
  const playerIds = ctx.players.map((player) => player.id);
  const items: readonly QuizContent["items"][number][] = ctx.content.items;
  const questions = ctx.rng.shuffle(items).slice(0, itemsNeeded(playerIds.length, ctx.options)).map((item) => makeQuestion(item, ctx.rng));
  const start: LifeboatState = {
    phase: "question",
    playerIds,
    questions,
    questionIndex: 0,
    // A thin selection of packs shortens the sinking and keeps the race.
    seaCount: Math.max(0, questions.length - raceQuestions(ctx.options)),
    goal: isQuick(ctx.options) ? QUICK_RACE_GOAL : RACE_GOAL,
    picks: {},
    overboard: [],
    sharks: [],
    turned: [],
    misses: {},
    fallen: [],
    challengeOrder: challengeOrder(ctx.rng),
    challengesPlayed: 0,
    challenge: null,
    attempts: {},
    sabotage: {},
    saboteurs: [],
    rescued: [],
    steps: {},
    bites: [],
    saved: [],
    gained: {},
    scores: forEach(playerIds, () => 0),
    tallies: forEach(playerIds, () => ({ right: 0, dips: 0, rescues: 0, sabotages: 0, bites: 0 })),
    mood: ctx.rng.int(1000),
    finished: false,
    deadline: null,
  };
  return openQuestion(start, 0, ctx);
}

// ---------- Phases ----------

function startingStep(state: LifeboatState, id: PlayerId): number {
  if (state.sharks.includes(id)) return RACE_STARTS.shark;
  return state.overboard.includes(id) ? RACE_STARTS.water : RACE_STARTS.deck;
}

function openQuestion(state: LifeboatState, questionIndex: number, ctx: Ctx): LifeboatState {
  if (state.playerIds.length === 0) return { ...state, finished: true, deadline: null };
  const isRaceStart = questionIndex === state.seaCount;
  return {
    ...state,
    phase: "question",
    questionIndex,
    picks: {},
    fallen: [],
    challenge: null,
    attempts: {},
    sabotage: {},
    saboteurs: [],
    turned: [],
    bites: [],
    rescued: [],
    gained: {},
    steps: isRaceStart ? forEach(state.playerIds, (id) => startingStep(state, id)) : state.steps,
    deadline: ctx.now + inputMs(QUESTION_MS, ctx),
  };
}

function tallied(state: LifeboatState, ids: readonly PlayerId[], key: keyof PlayerTally): LifeboatState["tallies"] {
  const next = { ...state.tallies };
  for (const id of ids) {
    const tally = next[id];
    if (tally !== undefined) next[id] = { ...tally, [key]: tally[key] + 1 };
  }
  return next;
}

function isRace(state: LifeboatState): boolean {
  return state.questionIndex >= state.seaCount;
}

function isDry(state: LifeboatState, id: PlayerId): boolean {
  return !state.overboard.includes(id) && !state.sharks.includes(id);
}

/** Points for a right answer: the race pays everyone the same, the sinking pays the deck double. */
function pointsFor(state: LifeboatState, id: PlayerId): number {
  return isRace(state) || isDry(state, id) ? DECK_POINTS : WATER_POINTS;
}

/** The runner closest to the boat that this shark has caught up with. */
function preyOf(state: LifeboatState, shark: PlayerId, rng: Rng): PlayerId | undefined {
  const stepOf = (id: PlayerId) => state.steps[id] ?? 0;
  const swapped = new Set(state.bites.flatMap(({ shark: biter, prey }) => [biter, prey]));
  const within = state.playerIds.filter(
    (id) => !state.sharks.includes(id) && !swapped.has(id) && stepOf(id) < state.goal && stepOf(id) <= stepOf(shark),
  );
  return rng.shuffle(within).reduce<PlayerId | undefined>((best, id) => (best === undefined || stepOf(id) > stepOf(best) ? id : best), undefined);
}

/** A bite swaps the two: the shark runs on from where it is, and the prey starts hunting from the back. */
function bite(state: LifeboatState, shark: PlayerId, rng: Rng): LifeboatState {
  const prey = preyOf(state, shark, rng);
  if (prey === undefined) return state;
  const bites: Bite[] = [...state.bites, { shark, prey }];
  return {
    ...state, bites, sharks: [...state.sharks.filter((id) => id !== shark), prey], steps: { ...state.steps, [prey]: RACE_STARTS.shark },
  };
}

function runRace(state: LifeboatState, right: readonly PlayerId[], rng: Rng): LifeboatState {
  const steps = forEach(state.playerIds, (id) => (state.steps[id] ?? 0) + (right.includes(id) ? 1 : 0));
  // Only a shark that got the question right has the breath to bite.
  const hunters = rng.shuffle(right.filter((id) => state.sharks.includes(id)));
  const bitten = hunters.reduce((next, shark) => bite(next, shark, rng), { ...state, steps });
  const biters = bitten.bites.map(({ shark }) => shark);
  const extra = Object.fromEntries(biters.map((id) => [id, BITE_POINTS]));
  return {
    ...bitten, gained: addPoints(state.gained, extra), scores: addPoints(state.scores, extra), tallies: tallied(bitten, biters, "bites"),
  };
}

function closeQuestion(state: LifeboatState, ctx: Ctx): LifeboatState {
  const correct = state.questions[state.questionIndex]?.correct;
  const right = state.playerIds.filter((id) => state.picks[id] === correct);
  const gained = Object.fromEntries(right.map((id) => [id, pointsFor(state, id)]));
  const shown: LifeboatState = {
    ...state,
    phase: "reveal",
    gained,
    scores: addPoints(state.scores, gained),
    tallies: tallied(state, right, "right"),
    deadline: ctx.now + revealMs(REVEAL_MS, ctx),
  };
  if (isRace(state)) return runRace(shown, right, ctx.rng);
  const fallen = state.playerIds.filter((id) => !right.includes(id) && isDry(state, id));
  return { ...shown, fallen, overboard: [...state.overboard, ...fallen], tallies: tallied(shown, fallen, "dips") };
}

function openChallenge(state: LifeboatState, ctx: Ctx): LifeboatState {
  const type = state.challengeOrder[state.challengesPlayed % state.challengeOrder.length] ?? "shoal";
  return {
    ...state,
    phase: "challenge",
    challenge: makeChallenge(type, ctx.now, ctx.rng),
    challengesPlayed: state.challengesPlayed + 1,
    attempts: {},
    sabotage: {},
    gained: {},
    deadline: ctx.now + inputMs(CHALLENGE_MS, ctx),
  };
}

function closeChallenge(state: LifeboatState, ctx: Ctx): LifeboatState {
  // Unreachable: the phase opens with a challenge. Moving on beats a room that never does.
  if (state.challenge === null) return openQuestion(state, state.questionIndex + 1, ctx);
  const challenge = withTraps(state.challenge, state.sabotage, ctx.rng);
  const rescued = rescuedBy(challenge, state.overboard, state.attempts);
  const lost = state.overboard.filter((id) => !rescued.includes(id));
  const misses = Object.fromEntries(lost.map((id) => [id, (state.misses[id] ?? 0) + 1]));
  const turned = lost.filter((id) => (misses[id] ?? 0) >= MISSES_TO_SHARK);
  const saboteurs = saboteursOf(challenge, state.sabotage, lost, state.attempts);
  const gained = Object.fromEntries([...rescued.map((id) => [id, RESCUE_POINTS]), ...saboteurs.map((id) => [id, SABOTAGE_POINTS])]);
  const next: LifeboatState = {
    ...state,
    phase: "rescue",
    challenge,
    rescued,
    overboard: lost.filter((id) => !turned.includes(id)),
    misses,
    turned,
    sharks: [...state.sharks, ...turned],
    saboteurs,
    gained,
    scores: addPoints(state.scores, gained),
    tallies: tallied(state, rescued, "rescues"),
    deadline: ctx.now + revealMs(RESCUE_MS, ctx),
  };
  return { ...next, tallies: tallied(next, saboteurs, "sabotages") };
}

/** Whoever got furthest is in the boat: everyone who reached it, or the closest when nobody did. */
function openBoat(state: LifeboatState, ctx: Ctx): LifeboatState {
  const runners = state.playerIds.filter((id) => !state.sharks.includes(id));
  // With nobody left to hunt, the boat is the sharks' to take.
  const racers = runners.length > 0 ? runners : state.playerIds;
  const furthest = Math.max(0, ...racers.map((id) => state.steps[id] ?? 0));
  const saved = racers.filter((id) => (state.steps[id] ?? 0) === furthest);
  const gained = Object.fromEntries(saved.map((id) => [id, SAVED_POINTS]));
  return {
    ...state, phase: "boat", saved, gained, scores: addPoints(state.scores, gained), deadline: ctx.now + revealMs(BOAT_MS, ctx),
  };
}

function isRaceOver(state: LifeboatState): boolean {
  const isLast = state.questionIndex + 1 >= state.questions.length;
  return isRace(state) && (isLast || state.playerIds.some((id) => (state.steps[id] ?? 0) >= state.goal));
}

function afterReveal(state: LifeboatState, ctx: Ctx): LifeboatState {
  if (isRaceOver(state)) return openBoat(state, ctx);
  if (!isRace(state) && state.overboard.length > 0) return openChallenge(state, ctx);
  return openQuestion(state, state.questionIndex + 1, ctx);
}

const DEADLINE_HANDLERS = {
  question: closeQuestion,
  reveal: afterReveal,
  challenge: closeChallenge,
  rescue: (state, ctx) => openQuestion(state, state.questionIndex + 1, ctx),
  boat: (state) => ({ ...state, finished: true, deadline: null }),
} satisfies Record<LifeboatState["phase"], (state: LifeboatState, ctx: Ctx) => LifeboatState>;

export function onDeadline(state: LifeboatState, ctx: Ctx): LifeboatState {
  return state.finished ? state : DEADLINE_HANDLERS[state.phase](state, ctx);
}

/** Everybody has a spot to choose, but nobody has to send a wave. */
function challengeWait({ challenge, playerIds, overboard, attempts, sabotage }: LifeboatState): PhaseWait {
  const isForAll = challenge !== null && isSpotChallenge(challenge) && overboard.length > 0;
  return { playerIds: isForAll ? playerIds : overboard, isDone: (id) => attempts[id] !== undefined || sabotage[id] !== undefined };
}

/** Who the phase waits for, or null in one that only shows something. */
function waitOf(state: LifeboatState): PhaseWait | null {
  if (state.phase === "question") return { playerIds: state.playerIds, isDone: (id) => state.picks[id] !== undefined };
  if (state.phase === "challenge") return challengeWait(state);
  return null;
}

function settle(state: LifeboatState, ctx: Ctx): LifeboatState {
  const wait = waitOf(state);
  if (wait === null) return state;
  // The last swimmer can leave the room mid-challenge, and then there is nobody to wait for.
  if (wait.playerIds.length === 0 || everyoneDone(wait)) return onDeadline(state, ctx);
  return graceDeadline(state, wait, ctx);
}

// ---------- Actions ----------

const questionNumber = z.number().int().min(0).max(99);

export const lifeboatActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("pick"), question: questionNumber, option: z.number().int().min(0).max(OPTIONS_PER_QUESTION - 1) }),
  z.object({
    type: z.literal("attempt"),
    question: questionNumber,
    value: z.array(z.number().int().min(0).max(MAX_HOLD_MS)).min(1).max(SEQUENCE_LENGTH),
  }),
  z.object({ type: z.literal("sabotage"), question: questionNumber, spot: z.number().int().min(0).max(SPOT_COUNTS.crates - 1) }),
]) satisfies ZodType<LifeboatAction>;

function applyPick(state: LifeboatState, playerId: PlayerId, option: number, ctx: Ctx): LifeboatState {
  const isOpen = state.phase === "question" && state.picks[playerId] === undefined;
  if (!isOpen || option >= (state.questions[state.questionIndex]?.options.length ?? 0)) return state;
  return settle({ ...state, picks: { ...state.picks, [playerId]: option } }, ctx);
}

function isSpotOn(challenge: Challenge | null, spot: number): boolean {
  return challenge !== null && isSpotChallenge(challenge) && spot < SPOT_COUNTS[challenge.type];
}

/** Whether an attempt names a rope or a crate that is not there. */
function isOffTheMap(challenge: Challenge | null, [spot = 0]: readonly number[]): boolean {
  return challenge !== null && isSpotChallenge(challenge) && !isSpotOn(challenge, spot);
}

function applyAttempt(state: LifeboatState, playerId: PlayerId, value: number[], ctx: Ctx): LifeboatState {
  const isOpen = state.phase === "challenge" && state.overboard.includes(playerId) && state.attempts[playerId] === undefined;
  return isOpen && !isOffTheMap(state.challenge, value) ? settle({ ...state, attempts: { ...state.attempts, [playerId]: value } }, ctx) : state;
}

/** What a dry player's sabotage comes to, or null when they have none left to do. */
function nextSabotage({ challenge, sabotage }: LifeboatState, playerId: PlayerId, spot: number): number[] | null {
  const done = sabotage[playerId];
  if (challenge?.type === "steady") {
    const waves = done?.[0] ?? 0;
    return waves < WAVES_EACH ? [waves + 1] : null;
  }
  return done === undefined && isSpotOn(challenge, spot) ? [spot] : null;
}

function applySabotage(state: LifeboatState, playerId: PlayerId, spot: number, ctx: Ctx): LifeboatState {
  if (state.phase !== "challenge" || state.overboard.includes(playerId)) return state;
  const choice = nextSabotage(state, playerId, spot);
  return choice === null ? state : settle({ ...state, sabotage: { ...state.sabotage, [playerId]: choice } }, ctx);
}

export function onAction(state: LifeboatState, playerId: PlayerId, action: LifeboatAction, ctx: Ctx): LifeboatState {
  if (state.finished || action.question !== state.questionIndex || !state.playerIds.includes(playerId)) return state;
  if (action.type === "pick") return applyPick(state, playerId, action.option, ctx);
  if (action.type === "attempt") return applyAttempt(state, playerId, action.value, ctx);
  return applySabotage(state, playerId, action.spot, ctx);
}

// ---------- The roster ----------

export function onPlayerRemoved(state: LifeboatState, playerId: PlayerId, ctx: Ctx): LifeboatState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  const without = (ids: readonly PlayerId[]) => ids.filter((id) => id !== playerId);
  return settle({
    ...state,
    playerIds: without(state.playerIds),
    overboard: without(state.overboard),
    sharks: without(state.sharks),
    turned: without(state.turned),
    misses: withoutKey(state.misses, playerId),
    saboteurs: without(state.saboteurs),
    sabotage: withoutKey(state.sabotage, playerId),
    bites: state.bites.filter(({ shark, prey }) => shark !== playerId && prey !== playerId),
    fallen: without(state.fallen),
    rescued: without(state.rescued),
    saved: without(state.saved),
    picks: withoutKey(state.picks, playerId),
    attempts: withoutKey(state.attempts, playerId),
    steps: withoutKey(state.steps, playerId),
    gained: withoutKey(state.gained, playerId),
    scores: withoutKey(state.scores, playerId),
    tallies: withoutKey(state.tallies, playerId),
  }, ctx);
}

export function onPlayersChanged(state: LifeboatState, ctx: Ctx): LifeboatState {
  const wait = state.finished ? null : waitOf(state);
  return wait === null ? state : graceDeadline(state, wait, ctx);
}

// ---------- Bots and awards ----------

function botAttempt(challenge: NonNullable<LifeboatPlayerView["challenge"]>, rng: Rng): number[] {
  if (challenge.type === "shoal") return [14 + rng.int(24)];
  if (challenge.type === "signals") return Array.from({ length: SEQUENCE_LENGTH }, () => rng.int(SIGNAL_COUNT));
  if (challenge.type === "ropes" || challenge.type === "crates") return [rng.int(SPOT_COUNTS[challenge.type])];
  if (challenge.type === "steady") return [STEADY_MS / 2 + rng.int(STEADY_MS / 2)];
  return [(challenge.targetMs ?? 5000) - 1500 + rng.int(3000)];
}

function botInChallenge(view: LifeboatPlayerView, rng: Rng): LifeboatAction | null {
  const { challenge, questionIndex: question } = view;
  if (challenge === null) return null;
  if (view.isOverboard) return view.myAttempt === null ? { type: "attempt", question, value: botAttempt(challenge, rng) } : null;
  if (challenge.sabotage === null || view.mySabotages >= (challenge.type === "steady" ? WAVES_EACH : 1)) return null;
  return { type: "sabotage", question, spot: rng.int(challenge.sabotage) };
}

export function bot(view: LifeboatPlayerView, rng: Rng): LifeboatAction | null {
  const question = view.questionIndex;
  if (view.phase === "question" && view.myPick === null) return { type: "pick", question, option: rng.int(view.options.length) };
  return view.phase === "challenge" ? botInChallenge(view, rng) : null;
}

export function awards(state: LifeboatState): Award[] {
  const counts = (key: keyof PlayerTally) => forEach(state.playerIds, (id) => state.tallies[id]?.[key] ?? 0);
  // The room shows the first three, so the rarer feats come first.
  return [
    topAward("jaws", counts("bites"), 1),
    topAward("rope-cutter", counts("sabotages"), 2),
    topAward("know-it-all", counts("right"), 3),
    topAward("cat-lives", counts("rescues"), 2),
    topAward("sea-dog", counts("dips"), 2),
  ].filter((award): award is Award => award !== null);
}

export const lifeboat: GameDefinition<LifeboatState, LifeboatAction, LifeboatHostView, LifeboatPlayerView, QuizContent> = {
  id: "lifeboat",
  name: "Lifeboat",
  blurb: "The ship is sinking. Know the answer, or swim for it.",
  minPlayers: LIFEBOAT_MIN_PLAYERS,
  maxPlayers: LIFEBOAT_MAX_PLAYERS,
  minutes: LIFEBOAT_MINUTES,
  quickMinutes: () => LIFEBOAT_QUICK_MINUTES,
  contentKind: "facts",
  contentKindFor: (options) => (options.topic === "culture" ? "trivia" : "facts"),
  itemsNeeded,
  usedContentIds: (state) => state.questions.map((question) => question.id),
  setup,
  actionSchema: lifeboatActionSchema,
  onAction,
  nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => (isReactPhase(state.phase) ? REVEAL_LANDED_MS : null),
  onDeadline,
  onPlayerRemoved,
  onPlayersChanged,
  hostView: (state) => buildHostView(state),
  playerView: (state, playerId) => buildPlayerView(state, playerId),
  isOver: (state) => state.finished,
  scores: (state) => state.scores,
  bot,
  awards,
  canReact: (state) => isReactPhase(state.phase),
};
