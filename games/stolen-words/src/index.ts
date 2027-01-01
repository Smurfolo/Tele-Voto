// Stolen Words: pure, deterministic GameDefinition. No I/O, no Date.now, no Math.random.
import { z, type ZodType } from "zod";
import {
  answerDuel, castDuelVote, closeDuel, dealDuels, DUEL_REVEAL_LANDED_MS, duelAwards, duelVoteSchema, everyoneDone, graceDeadline,
  inputMs, isQuick, openDuel, pickDuelVote, settleDuel, sideOf, watchDuel, withoutDuelPlayer,
} from "@opg/sdk";
import type { Duel, DuelSide, GameContext, GameDefinition, PhaseWait, Rng, Scrap, ScrapContent } from "@opg/sdk";
import type { PlayerId, RoomOptions } from "@opg/protocol";
import {
  COLLECT_MS, COMPOSE_MS, isReactPhase, MAX_TILES, OPENERS_PER_PLAYER, QUICK_ROUNDS_PER_GAME, REPLY_MAX_LENGTH, ROUNDS_PER_GAME,
  STOLEN_MAX_PLAYERS, STOLEN_MIN_PLAYERS, STOLEN_MINUTES, STOLEN_QUICK_MINUTES,
  type Opener, type StolenAction, type StolenHostView, type StolenPlayerView, type StolenState,
} from "./state";
import { boardFor, pickedTiles, sentenceOf, withLenders } from "./tiles";
import { buildHostView, buildPlayerView, isPhaseDone } from "./views";

export * from "./state";

type Ctx = GameContext<ScrapContent>;

function roundsFor(options: RoomOptions | undefined): number {
  return isQuick(options) ? QUICK_ROUNDS_PER_GAME : ROUNDS_PER_GAME;
}

/** One scrap per player and round: its prompt makes a duel, its openers feed the boards. */
function itemsNeeded(playerCount: number, options?: RoomOptions): number {
  return playerCount * roundsFor(options);
}

// ---------- Rounds ----------

/** Every player gets OPENERS_PER_PLAYER questions, out of all the ones this round's scraps bring. */
function dealOpeners(playerIds: readonly PlayerId[], scraps: readonly Scrap[], rng: Rng): Opener[] {
  const questions = rng.shuffle(scraps.flatMap((scrap) => scrap.openers));
  return playerIds.flatMap((playerId, seat) =>
    questions.slice(seat * OPENERS_PER_PLAYER, (seat + 1) * OPENERS_PER_PLAYER).map((question) => ({ playerId, question, reply: null })),
  );
}

/** Deals a round to whoever is still playing; the game ends when there is no duel left to deal. */
function startRound(state: StolenState, roundIndex: number, ctx: Ctx): StolenState {
  const scraps = state.scraps.slice(state.scrapsUsed, state.scrapsUsed + state.playerIds.length);
  const duels = roundIndex < state.roundCount ? dealDuels(ctx.rng.shuffle(state.playerIds), scraps) : [];
  if (duels.length === 0) return { ...state, finished: true, deadline: null };
  return {
    ...state,
    phase: "collect",
    roundIndex,
    duels,
    duelIndex: 0,
    scrapsUsed: state.scrapsUsed + duels.length,
    openers: dealOpeners(state.playerIds, scraps, ctx.rng),
    boards: [],
    votes: {},
    reveal: null,
    pointsThisRound: {},
    deadline: ctx.now + inputMs(COLLECT_MS, ctx),
  };
}

export function setup(ctx: Ctx): StolenState {
  const playerIds = ctx.players.map((player) => player.id);
  const start: StolenState = {
    phase: "collect",
    playerIds,
    scraps: ctx.rng.shuffle(ctx.content.items).slice(0, itemsNeeded(playerIds.length, ctx.options)),
    scrapsUsed: 0,
    openers: [],
    boards: [],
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

/** The scrap a duel of this round came from: they were dealt in the same order. */
function glueOf(state: StolenState, duel: number): readonly string[] {
  return state.scraps[state.scrapsUsed - state.duels.length + duel]?.glue ?? [];
}

function startCompose(state: StolenState, ctx: Ctx): StolenState {
  const boards = state.duels.map(({ authorIds }, index): StolenState["boards"][number] => {
    const glue = glueOf(state, index);
    return [boardFor(authorIds[0], state.openers, glue, ctx.rng), boardFor(authorIds[1], state.openers, glue, ctx.rng)];
  });
  return { ...state, phase: "compose", boards, deadline: ctx.now + inputMs(COMPOSE_MS, ctx) };
}

/** The next duel from `from` on, or the next round once there is none left. */
function moveOn(state: StolenState, from: number, ctx: Ctx): StolenState {
  return openDuel(state, from, ctx) ?? startRound(state, state.roundIndex + 1, ctx);
}

function deskWait(state: StolenState): PhaseWait {
  return { playerIds: state.playerIds, isDone: (id) => isPhaseDone(state, id) };
}

function endDesk(state: StolenState, ctx: Ctx): StolenState {
  return state.phase === "collect" ? startCompose(state, ctx) : moveOn(state, 0, ctx);
}

function settle(state: StolenState, ctx: Ctx): StolenState {
  if (state.phase === "vote") return settleDuel(state, ctx);
  if (state.phase === "reveal") return state;
  const wait = deskWait(state);
  return everyoneDone(wait) ? endDesk(state, ctx) : graceDeadline(state, wait, ctx);
}

// ---------- Actions ----------

const roundSchema = z.number().int().min(0).max(9);

export const stolenActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("reply"),
    round: roundSchema,
    opener: z.number().int().min(0).max(63),
    text: z.string().max(200).trim().min(1).max(REPLY_MAX_LENGTH),
  }),
  z.object({
    type: z.literal("compose"),
    round: roundSchema,
    duel: z.number().int().min(0).max(15),
    tiles: z.array(z.number().int().min(0).max(63)).min(1).max(MAX_TILES),
  }),
  duelVoteSchema,
]) satisfies ZodType<StolenAction>;

type ActionOf<T extends StolenAction["type"]> = Extract<StolenAction, { type: T }>;

function applyReply(state: StolenState, playerId: PlayerId, action: ActionOf<"reply">, ctx: Ctx): StolenState {
  const opener = state.openers[action.opener];
  if (state.phase !== "collect" || opener === undefined) return state;
  if (opener.playerId !== playerId || opener.reply !== null) return state;
  const openers = state.openers.map((each) => (each === opener ? { ...opener, reply: action.text } : each));
  return settle({ ...state, openers }, ctx);
}

/** The duels with one author's answer in, and who lent it words, or null when the pick or the answer is refused. */
function withComposed(state: StolenState, playerId: PlayerId, side: DuelSide, { duel, tiles: picks }: ActionOf<"compose">): Duel[] | null {
  const tiles = pickedTiles(state.boards[duel]?.[side] ?? [], picks);
  if (tiles === null) return null;
  const duels = answerDuel(state.duels, duel, playerId, sentenceOf(tiles.map(({ text }) => text)));
  return duels?.map((each, index) => (index === duel ? withLenders(each, side, tiles) : each)) ?? null;
}

function applyCompose(state: StolenState, playerId: PlayerId, action: ActionOf<"compose">, ctx: Ctx): StolenState {
  const duel = state.duels[action.duel];
  const side = duel === undefined ? null : sideOf(duel, playerId);
  if (state.phase !== "compose" || side === null) return state;
  const duels = withComposed(state, playerId, side, action);
  return duels === null ? state : settle({ ...state, duels }, ctx);
}

export function onAction(state: StolenState, playerId: PlayerId, action: StolenAction, ctx: Ctx): StolenState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  if (action.type === "vote") return castDuelVote(state, playerId, action, ctx);
  if (action.round !== state.roundIndex) return state;
  return action.type === "reply" ? applyReply(state, playerId, action, ctx) : applyCompose(state, playerId, action, ctx);
}

// ---------- The clock and the roster ----------

const DEADLINE_HANDLERS = {
  collect: endDesk,
  compose: endDesk,
  vote: (state, ctx) => closeDuel(state, ctx),
  reveal: (state, ctx) => moveOn(state, state.duelIndex + 1, ctx),
} satisfies Record<StolenState["phase"], (state: StolenState, ctx: Ctx) => StolenState>;

export function onDeadline(state: StolenState, ctx: Ctx): StolenState {
  return state.finished ? state : DEADLINE_HANDLERS[state.phase](state, ctx);
}

export function onPlayerRemoved(state: StolenState, playerId: PlayerId, ctx: Ctx): StolenState {
  if (state.finished || !state.playerIds.includes(playerId)) return state;
  return settle(withoutDuelPlayer(state, playerId), ctx);
}

export function onPlayersChanged(state: StolenState, ctx: Ctx): StolenState {
  if (state.finished) return state;
  if (state.phase === "vote" || state.phase === "reveal") return watchDuel(state, ctx);
  return graceDeadline(state, deskWait(state), ctx);
}

const BOT_REPLIES = ["I would sleep until noon and then eat cake", "My neighbour sings to the fridge", "Two small dogs on a slow train", "Never on a Monday"];

function botDesk(view: StolenPlayerView, rng: Rng): StolenAction | null {
  const round = view.roundNumber - 1;
  const opener = view.openers.find((each) => each.reply === null);
  if (opener !== undefined) return { type: "reply", round, opener: opener.opener, text: rng.pick(BOT_REPLIES) };
  const task = view.tasks.find((each) => each.answer === null);
  if (task === undefined) return null;
  return { type: "compose", round, duel: task.duel, tiles: rng.shuffle(task.words.map((_, index) => index)).slice(0, 5) };
}

export function bot(view: StolenPlayerView, rng: Rng): StolenAction | null {
  return view.phase === "vote" ? pickDuelVote(view.duel, view.mine, rng) : botDesk(view, rng);
}

export const stolenWords: GameDefinition<StolenState, StolenAction, StolenHostView, StolenPlayerView, ScrapContent> = {
  id: "stolen-words",
  name: "Stolen Words",
  blurb: "Answer the awkward ones using only words your friends wrote.",
  minPlayers: STOLEN_MIN_PLAYERS,
  maxPlayers: STOLEN_MAX_PLAYERS,
  minutes: STOLEN_MINUTES,
  quickMinutes: () => STOLEN_QUICK_MINUTES,
  contentKind: "scraps",
  itemsNeeded,
  usedContentIds: (state) => state.scraps.map((scrap) => scrap.id),
  setup,
  actionSchema: stolenActionSchema,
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
