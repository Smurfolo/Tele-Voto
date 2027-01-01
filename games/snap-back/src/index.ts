// Snap Back: pure, deterministic GameDefinition. No I/O, no Date.now, no Math.random.
import { z, type ZodType } from "zod";
import {
  answerDuel, castDuelVote, closeDuel, dealDuels, DUEL_REVEAL_LANDED_MS, duelAwards, duelVoteSchema, everyoneDone, graceDeadline,
  hasAnsweredDuels, inputMs, isQuick, openDuel, pickDuelVote, settleDuel, watchDuel, withoutDuelPlayer,
} from "@opg/sdk";
import type { GameContext, GameDefinition, PhaseWait, QuipContent, Rng } from "@opg/sdk";
import type { PlayerId, RoomOptions } from "@opg/protocol";
import {
  ANSWER_MAX_LENGTH, isReactPhase, QUICK_ROUNDS_PER_GAME, ROUNDS_PER_GAME, SNAP_MAX_PLAYERS, SNAP_MIN_PLAYERS, SNAP_MINUTES,
  SNAP_QUICK_MINUTES, WRITE_MS, type SnapAction, type SnapHostView, type SnapPlayerView, type SnapState,
} from "./state";
import { buildHostView, buildPlayerView } from "./views";

export * from "./state";

type Ctx = GameContext<QuipContent>;

function roundsFor(options: RoomOptions | undefined): number {
  return isQuick(options) ? QUICK_ROUNDS_PER_GAME : ROUNDS_PER_GAME;
}

/** One prompt per player and round. */
function itemsNeeded(playerCount: number, options?: RoomOptions): number {
  return playerCount * roundsFor(options);
}

// ---------- Rounds ----------

/** Deals a round's duels to whoever is still playing; the game ends when there are none to deal. */
function startRound(state: SnapState, roundIndex: number, ctx: Ctx): SnapState {
  const prompts = state.prompts.slice(state.promptsUsed);
  const duels = roundIndex < state.roundCount ? dealDuels(ctx.rng.shuffle(state.playerIds), prompts) : [];
  if (duels.length === 0) return { ...state, finished: true, deadline: null };
  return {
    ...state,
    phase: "write",
    roundIndex,
    duels,
    duelIndex: 0,
    promptsUsed: state.promptsUsed + duels.length,
    votes: {},
    reveal: null,
    pointsThisRound: {},
    deadline: ctx.now + inputMs(WRITE_MS, ctx),
  };
}

export function setup(ctx: Ctx): SnapState {
  const playerIds = ctx.players.map((player) => player.id);
  const start: SnapState = {
    phase: "write",
    playerIds,
    prompts: ctx.rng.shuffle(ctx.content.items).slice(0, itemsNeeded(playerIds.length, ctx.options)),
    promptsUsed: 0,
    roundIndex: 0,
    roundCount: roundsFor(ctx.options),
    duels: [],
    duelIndex: 0,
    votes: {},
    reveal: null,
    pointsThisRound: {},
    scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
    finished: false,
    deadline: null,
    history: [],
  };
  return startRound(start, 0, ctx);
}

/** The next duel from `from` on, or the next round once there is none left. */
function moveOn(state: SnapState, from: number, ctx: Ctx): SnapState {
  return openDuel(state, from, ctx) ?? startRound(state, state.roundIndex + 1, ctx);
}

function writeWait(state: SnapState): PhaseWait {
  return { playerIds: state.playerIds, isDone: (id) => hasAnsweredDuels(state.duels, id) };
}

function settle(state: SnapState, ctx: Ctx): SnapState {
  if (state.phase === "vote") return settleDuel(state, ctx);
  if (state.phase !== "write") return state;
  const wait = writeWait(state);
  return everyoneDone(wait) ? moveOn(state, 0, ctx) : graceDeadline(state, wait, ctx);
}

// ---------- Actions ----------

export const snapActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("answer"),
    round: z.number().int().min(0).max(9),
    duel: z.number().int().min(0).max(15),
    text: z.string().max(200).trim().min(1).max(ANSWER_MAX_LENGTH),
  }),
  duelVoteSchema,
]) satisfies ZodType<SnapAction>;

function applyAnswer(state: SnapState, playerId: PlayerId, action: Extract<SnapAction, { type: "answer" }>, ctx: Ctx): SnapState {
  if (state.phase !== "write" || action.round !== state.roundIndex || !state.playerIds.includes(playerId)) return state;
  const duels = answerDuel(state.duels, action.duel, playerId, action.text);
  return duels === null ? state : settle({ ...state, duels }, ctx);
}

export function onAction(state: SnapState, playerId: PlayerId, action: SnapAction, ctx: Ctx): SnapState {
  if (state.finished) return state;
  if (action.type === "vote") return castDuelVote(state, playerId, action, ctx);
  return applyAnswer(state, playerId, action, ctx);
}

// ---------- The clock and the roster ----------

const DEADLINE_HANDLERS = {
  write: (state, ctx) => moveOn(state, 0, ctx),
  vote: (state, ctx) => closeDuel(state, ctx),
  reveal: (state, ctx) => moveOn(state, state.duelIndex + 1, ctx),
} satisfies Record<SnapState["phase"], (state: SnapState, ctx: Ctx) => SnapState>;

export function onDeadline(state: SnapState, ctx: Ctx): SnapState {
  return state.finished ? state : DEADLINE_HANDLERS[state.phase](state, ctx);
}

export function onPlayerRemoved(state: SnapState, playerId: PlayerId, ctx: Ctx): SnapState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  return settle(withoutDuelPlayer(state, playerId), ctx);
}

export function onPlayersChanged(state: SnapState, ctx: Ctx): SnapState {
  if (state.finished) return state;
  return state.phase === "write" ? graceDeadline(state, writeWait(state), ctx) : watchDuel(state, ctx);
}

const BOT_ANSWERS = ["my uncle's boat", "a very small horse", "soup, but angry", "nobody asked", "three ducks in a coat"];

export function bot(view: SnapPlayerView, rng: Rng): SnapAction | null {
  const task = view.tasks.find((each) => each.answer === null);
  if (task !== undefined) return { type: "answer", round: view.roundNumber - 1, duel: task.duel, text: rng.pick(BOT_ANSWERS) };
  return pickDuelVote(view.duel, view.mine, rng);
}

export const snapBack: GameDefinition<SnapState, SnapAction, SnapHostView, SnapPlayerView, QuipContent> = {
  id: "snap-back",
  name: "Snap Back",
  blurb: "Two answers, one prompt. The room picks the funnier one.",
  minPlayers: SNAP_MIN_PLAYERS,
  maxPlayers: SNAP_MAX_PLAYERS,
  minutes: SNAP_MINUTES,
  quickMinutes: () => SNAP_QUICK_MINUTES,
  contentKind: "quips",
  itemsNeeded,
  usedContentIds: (state) => state.prompts.map((prompt) => prompt.id),
  setup,
  actionSchema: snapActionSchema,
  onAction,
  nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => (state.phase === "reveal" ? DUEL_REVEAL_LANDED_MS : null),
  onDeadline,
  onPlayerRemoved,
  onPlayersChanged,
  hostView: (state) => buildHostView(state),
  playerView: (state, playerId) => buildPlayerView(state, playerId),
  isOver: (state) => state.finished,
  scores: (state) => state.scores,
  bot,
  awards: (state) => duelAwards(state),
  noTv: true,
  canReact: (state) => isReactPhase(state.phase),
};
