// Pitch Night: pure, deterministic GameDefinition. No I/O, no Date.now, no Math.random.
import {
  editDoodle, everyoneDone, graceDeadline, inputMs, isQuick, pullInDeadline, restoreDeadline, revealMs,
  type DoodleEdit, type GameContext, type GameDefinition, type PhaseWait, type ProblemContent,
} from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";
import { pitchNightAwards } from "./awards";
import { bot } from "./bot";
import { dealInventions, fundingOf, isInvestment, isPitchable, pickPresenter, pointsFrom, withoutKey } from "./rules";
import {
  DRAW_MS, INVEST_MS, isReactPhase, PITCH_MAX_PLAYERS, PITCH_MIN_PLAYERS, PITCH_MINUTES, PITCH_MS, PITCH_QUICK_MINUTES, pitchActionSchema,
  PROBLEM_MS, QUICK_PITCH_MS, RESULT_LANDED_MS, RESULT_MS, SUGGESTIONS_PER_PLAYER,
  type Invention, type PitchAction, type PitchHostView, type PitchPlayerView, type PitchState,
} from "./state";
import { buildHostView, buildPlayerView, isPhaseDone } from "./views";

export * from "./state";

type Ctx = GameContext<ProblemContent>;

/** Enough problems for every player's suggestions to be their own. */
function itemsNeeded(playerCount: number): number {
  return playerCount * SUGGESTIONS_PER_PLAYER;
}

export function setup(ctx: Ctx): PitchState {
  const playerIds = ctx.players.map((player) => player.id);
  const items = ctx.rng.shuffle(ctx.content.items).slice(0, itemsNeeded(playerIds.length));
  const promptsAt = (seat: number) => items.slice(seat * SUGGESTIONS_PER_PLAYER, (seat + 1) * SUGGESTIONS_PER_PLAYER).map((item) => item.prompt);
  return {
    phase: "problem",
    playerIds,
    pitchMs: isQuick(ctx.options) ? QUICK_PITCH_MS : PITCH_MS,
    suggestions: Object.fromEntries(playerIds.map((id, seat) => [id, promptsAt(seat)])),
    suggestionIds: items.map((item) => item.id),
    problems: {},
    ring: [],
    inventions: [],
    pitchIndex: 0,
    investments: {},
    funding: null,
    points: {},
    scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
    finished: false,
    deadline: ctx.now + inputMs(PROBLEM_MS, ctx),
  };
}

// ---------- Phases ----------

function finish(state: PitchState): PitchState {
  return { ...state, finished: true, deadline: null };
}

function startDraw(state: PitchState, ctx: Ctx): PitchState {
  const ring = ctx.rng.shuffle(state.playerIds);
  // Whoever ran out of time hands over the first problem they were offered.
  const inventions = dealInventions(ring, (id) => state.problems[id] ?? state.suggestions[id]?.[0] ?? "");
  if (inventions.length === 0) return finish(state);
  return { ...state, phase: "draw", ring, inventions, deadline: ctx.now + inputMs(DRAW_MS, ctx) };
}

/** The pitch's clock runs in full only while its presenter is here to talk. */
function gracePitch(state: PitchState, ctx: Ctx): PitchState {
  const presenterId = state.inventions[state.pitchIndex]?.presenterId ?? null;
  const isHere = presenterId !== null && ctx.connectedIds.includes(presenterId);
  return isHere ? restoreDeadline(state, ctx.now) : pullInDeadline(state, ctx.now);
}

function startPitch(state: PitchState, pitchIndex: number, ctx: Ctx): PitchState {
  const current = state.inventions[pitchIndex];
  if (current === undefined) return startInvest(state, ctx);
  const presenterId = pickPresenter(state, current);
  const inventions = state.inventions.map((each) => (each === current ? { ...each, presenterId } : each));
  return gracePitch({ ...state, phase: "pitch", pitchIndex, inventions, deadline: ctx.now + inputMs(state.pitchMs, ctx) }, ctx);
}

/** Only what has something to show goes on stage. */
function startPitches(state: PitchState, ctx: Ctx): PitchState {
  const inventions = ctx.rng.shuffle(state.inventions.filter(isPitchable));
  return inventions.length === 0 ? finish(state) : startPitch({ ...state, inventions }, 0, ctx);
}

function startInvest(state: PitchState, ctx: Ctx): PitchState {
  return { ...state, phase: "invest", deadline: ctx.now + inputMs(INVEST_MS, ctx) };
}

function startResult(state: PitchState, ctx: Ctx): PitchState {
  const funding = fundingOf(state);
  const points = pointsFrom(state, funding);
  const scores = Object.fromEntries(Object.entries(state.scores).map(([id, score]) => [id, score + (points[id] ?? 0)]));
  return { ...state, phase: "result", funding, points, scores, deadline: ctx.now + revealMs(RESULT_MS, ctx) };
}

const NEXT_PHASE = {
  problem: startDraw,
  draw: startPitches,
  pitch: (state, ctx) => startPitch(state, state.pitchIndex + 1, ctx),
  invest: startResult,
  result: finish,
} satisfies Record<PitchState["phase"], (state: PitchState, ctx: Ctx) => PitchState>;

/** Moves on when nobody is left to wait for, or minds the clock for whoever is missing. */
function settle(state: PitchState, ctx: Ctx): PitchState {
  if (state.phase === "result") return state;
  if (state.phase === "pitch") return gracePitch(state, ctx);
  const wait: PhaseWait = { playerIds: state.playerIds, isDone: (id) => isPhaseDone(state, id) };
  return everyoneDone(wait) ? NEXT_PHASE[state.phase](state, ctx) : graceDeadline(state, wait, ctx);
}

// ---------- Actions ----------

type ActionOf<T extends PitchAction["type"]> = Extract<PitchAction, { type: T }>;

function applyProblem(state: PitchState, playerId: PlayerId, { text }: ActionOf<"problem">, ctx: Ctx): PitchState {
  if (state.phase !== "problem" || state.problems[playerId] !== undefined) return state;
  return settle({ ...state, problems: { ...state.problems, [playerId]: text } }, ctx);
}

/** The state with this player's open invention changed, or the same state when there is none, or no change. */
function withInvention(state: PitchState, playerId: PlayerId, change: (mine: Invention) => Invention | null): PitchState {
  const mine = state.phase === "draw" ? state.inventions.find((each) => each.inventorId === playerId && !each.done) : undefined;
  const changed = mine === undefined ? null : change(mine);
  return changed === null ? state : { ...state, inventions: state.inventions.map((each) => (each === mine ? changed : each)) };
}

function applyEdit(state: PitchState, playerId: PlayerId, edit: DoodleEdit): PitchState {
  return withInvention(state, playerId, (mine) => {
    const doodle = editDoodle(mine.doodle, edit);
    return doodle === null ? null : { ...mine, doodle };
  });
}

function applyName(state: PitchState, playerId: PlayerId, { name }: ActionOf<"name">): PitchState {
  return withInvention(state, playerId, (mine) => (mine.name === name ? null : { ...mine, name }));
}

/** Handing in takes a drawing; a phone whose player cannot draw sends a squiggle. */
function applyDone(state: PitchState, playerId: PlayerId, { name }: ActionOf<"done">, ctx: Ctx): PitchState {
  const next = withInvention(state, playerId, (mine) => (mine.doodle.s.length > 0 ? { ...mine, name, done: true } : null));
  return next === state ? state : settle(next, ctx);
}

function applyPitchDone(state: PitchState, playerId: PlayerId, { pitch }: ActionOf<"pitch-done">, ctx: Ctx): PitchState {
  if (state.phase !== "pitch" || pitch !== state.pitchIndex) return state;
  return state.inventions[pitch]?.presenterId === playerId ? startPitch(state, pitch + 1, ctx) : state;
}

function applyInvest(state: PitchState, playerId: PlayerId, { tokens }: ActionOf<"invest">, ctx: Ctx): PitchState {
  if (state.phase !== "invest" || state.investments[playerId] !== undefined) return state;
  if (!isInvestment(state, playerId, tokens)) return state;
  return settle({ ...state, investments: { ...state.investments, [playerId]: [...tokens] } }, ctx);
}

function applyWriting(state: PitchState, playerId: PlayerId, action: ActionOf<"problem" | "invest" | "pitch-done">, ctx: Ctx): PitchState {
  if (action.type === "problem") return applyProblem(state, playerId, action, ctx);
  return action.type === "invest" ? applyInvest(state, playerId, action, ctx) : applyPitchDone(state, playerId, action, ctx);
}

export function onAction(state: PitchState, playerId: PlayerId, action: PitchAction, ctx: Ctx): PitchState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  if (action.type === "strokes" || action.type === "truncate") return applyEdit(state, playerId, action);
  if (action.type === "name") return applyName(state, playerId, action);
  return action.type === "done" ? applyDone(state, playerId, action, ctx) : applyWriting(state, playerId, action, ctx);
}

// ---------- The clock and the roster ----------

export function onDeadline(state: PitchState, ctx: Ctx): PitchState {
  return state.finished ? state : NEXT_PHASE[state.phase](state, ctx);
}

/** The state without the player, and without a drawing they never handed in. */
function kickOut(state: PitchState, playerId: PlayerId): PitchState {
  const isKept = (each: Invention) => state.phase !== "draw" || each.done || each.inventorId !== playerId;
  return {
    ...state,
    playerIds: state.playerIds.filter((id) => id !== playerId),
    suggestions: withoutKey(state.suggestions, playerId),
    problems: withoutKey(state.problems, playerId),
    inventions: state.inventions.filter(isKept),
    investments: withoutKey(state.investments, playerId),
    points: withoutKey(state.points, playerId),
    scores: withoutKey(state.scores, playerId),
  };
}

/** A pitch that lost its presenter starts again with another one. */
function replacePresenter(state: PitchState, ctx: Ctx): PitchState {
  const presenterId = state.inventions[state.pitchIndex]?.presenterId ?? null;
  return presenterId !== null && state.playerIds.includes(presenterId) ? state : startPitch(state, state.pitchIndex, ctx);
}

export function onPlayerRemoved(state: PitchState, playerId: PlayerId, ctx: Ctx): PitchState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  const next = kickOut(state, playerId);
  if (next.phase === "result") return next;
  if (next.playerIds.length < 2) return finish(next);
  return next.phase === "pitch" ? replacePresenter(next, ctx) : settle(next, ctx);
}

export function onPlayersChanged(state: PitchState, ctx: Ctx): PitchState {
  return state.finished ? state : settle(state, ctx);
}

export const pitchNight: GameDefinition<PitchState, PitchAction, PitchHostView, PitchPlayerView, ProblemContent> = {
  id: "pitch-night",
  name: "Pitch Night",
  blurb: "Invent a daft gadget, then sell somebody else's.",
  minPlayers: PITCH_MIN_PLAYERS,
  maxPlayers: PITCH_MAX_PLAYERS,
  minutes: PITCH_MINUTES,
  quickMinutes: () => PITCH_QUICK_MINUTES,
  contentKind: "problems",
  itemsNeeded,
  usedContentIds: (state) => state.suggestionIds,
  setup,
  actionSchema: pitchActionSchema,
  onAction,
  nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => (state.phase === "result" ? RESULT_LANDED_MS : null),
  onDeadline,
  onPlayerRemoved,
  onPlayersChanged,
  hostView: buildHostView,
  playerView: buildPlayerView,
  isOver: (state) => state.finished,
  scores: (state) => ({ ...state.scores }),
  bot,
  awards: pitchNightAwards,
  canReact: (state) => isReactPhase(state.phase),
};
