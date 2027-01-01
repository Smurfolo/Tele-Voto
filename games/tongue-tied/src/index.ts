// Tongue Tied: pure, deterministic GameDefinition. No I/O, no Date.now, no Math.random.
import { z, type ZodType } from "zod";
import { addPoints, inputMs, isQuick, pullInDeadline, restoreDeadline, revealMs, topAward, withoutKey } from "@opg/sdk";
import type { ForbiddenCardContent, GameContext, GameDefinition, Rng } from "@opg/sdk";
import type { Award, PlayerId, RoomOptions } from "@opg/protocol";
import { cardOnTable, countOf, gainedBy, passesLeft } from "./cards";
import {
  CARDS_PER_TURN, MAX_CARDS_PER_TURN, QUICK_TURNS_PER_TEAM, READY_MS, RECAP_LANDED_MS, RECAP_MS, TALK_MS, TONGUE_MAX_PLAYERS,
  TONGUE_MIN_PLAYERS, TONGUE_MINUTES, TONGUE_QUICK_MINUTES, TURNS_PER_TEAM, type Outcome, type PlayerRecord, type TongueAction,
  type TongueHostView, type TonguePlayerView, type TongueState,
} from "./state";
import { dealTeams, evenTeams, nextSpeaker, otherTeam, teamOf, teamOnTurn } from "./teams";
import { buildHostView, buildPlayerView } from "./views";

export * from "./state";

type Ctx = GameContext<ForbiddenCardContent>;

function turnsFor(options: RoomOptions | undefined): number {
  return 2 * (isQuick(options) ? QUICK_TURNS_PER_TEAM : TURNS_PER_TEAM);
}

function itemsNeeded(_playerCount: number, options?: RoomOptions): number {
  return turnsFor(options) * CARDS_PER_TURN;
}

// ---------- Turns ----------

/** A speaker whose phone is away gets a short grace, and their time back if they return. */
function watchSpeaker(state: TongueState, ctx: Ctx): TongueState {
  if (state.phase !== "ready") return state;
  return ctx.connectedIds.includes(state.speakerId) ? restoreDeadline(state, ctx.now) : pullInDeadline(state, ctx.now);
}

/** Calls up the next speaker of the team whose turn it is; after the last turn the game is over. */
function callUp(state: TongueState, turnIndex: number, ctx: Ctx): TongueState {
  const teams = evenTeams(state.teams);
  const speakerId = nextSpeaker(teams[teamOnTurn(turnIndex)], state.records, ctx.connectedIds);
  if (turnIndex >= state.turnCount || speakerId === undefined) return { ...state, finished: true, deadline: null };
  const called: TongueState = {
    ...state,
    phase: "ready",
    teams,
    turnIndex,
    speakerId,
    played: [],
    gained: null,
    deadline: ctx.now + inputMs(READY_MS, ctx),
    graceRestore: undefined,
  };
  return watchSpeaker(called, ctx);
}

const NO_RECORD: PlayerRecord = { turns: 0, guessed: 0, slips: 0, catches: 0 };

export function setup(ctx: Ctx): TongueState {
  const playerIds = ctx.players.map((player) => player.id);
  const turnCount = turnsFor(ctx.options);
  const start: TongueState = {
    phase: "ready",
    teams: dealTeams(ctx.rng.shuffle(playerIds)),
    teamScores: [0, 0],
    turnIndex: 0,
    turnCount,
    speakerId: "",
    deck: ctx.rng.shuffle(ctx.content.items).slice(0, turnCount * CARDS_PER_TURN),
    drawn: 0,
    played: [],
    records: Object.fromEntries(playerIds.map((id) => [id, NO_RECORD])),
    gained: null,
    scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
    finished: false,
    deadline: null,
  };
  return callUp(start, 0, ctx);
}

function startTalking(state: TongueState, ctx: Ctx): TongueState {
  return { ...state, phase: "talk", deadline: ctx.now + inputMs(TALK_MS, ctx), graceRestore: undefined };
}

/** Takes the card off the table. The next one is there at once. */
function playCard(state: TongueState, outcome: Outcome): TongueState {
  const card = cardOnTable(state);
  if (card === null) return state;
  return { ...state, drawn: state.drawn + 1, played: [...state.played, { word: card.word, outcome }] };
}

function withRecord(records: TongueState["records"], id: PlayerId, change: (record: PlayerRecord) => PlayerRecord): TongueState["records"] {
  const record = records[id];
  return record === undefined ? records : { ...records, [id]: change(record) };
}

/** Counts the turn up and pays both teams. */
function closeTurn(state: TongueState, ctx: Ctx): TongueState {
  const gained = gainedBy(state.played, teamOnTurn(state.turnIndex));
  const paid = Object.fromEntries(state.teams.flatMap((team, at) => team.map((id) => [id, gained[at] ?? 0])));
  return {
    ...state,
    phase: "recap",
    gained,
    teamScores: [state.teamScores[0] + gained[0], state.teamScores[1] + gained[1]],
    scores: addPoints(state.scores, paid),
    records: withRecord(state.records, state.speakerId, (record) => ({
      ...record,
      turns: record.turns + 1,
      guessed: record.guessed + countOf(state.played, "guessed"),
      slips: record.slips + countOf(state.played, "slip"),
    })),
    deadline: ctx.now + revealMs(RECAP_MS, ctx),
  };
}

// ---------- Actions ----------

const turn = z.number().int().min(0).max(2 * TURNS_PER_TEAM - 1);
const card = z.number().int().min(0).max(MAX_CARDS_PER_TURN - 1);

export const tongueActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), turn }),
  z.object({ type: z.literal("guessed"), turn, card }),
  z.object({ type: z.literal("pass"), turn, card }),
  z.object({ type: z.literal("slip"), turn, card }),
]) satisfies ZodType<TongueAction>;

type CardAction = Exclude<TongueAction, { type: "start" }>;

/** The speaker deals with guesses and passes; only the other team calls a forbidden word. */
function mayPlay(state: TongueState, playerId: PlayerId, type: CardAction["type"]): boolean {
  if (type === "slip") return teamOf(state.teams, playerId) === otherTeam(teamOnTurn(state.turnIndex));
  if (playerId !== state.speakerId) return false;
  return type === "guessed" || passesLeft(state.played) > 0;
}

/** The card's number keeps a second tap, or one that crossed another on the way, off the next card. */
function applyCard(state: TongueState, playerId: PlayerId, action: CardAction, ctx: Ctx): TongueState {
  if (state.phase !== "talk" || action.card !== state.played.length || !mayPlay(state, playerId, action.type)) return state;
  const next = playCard(state, action.type);
  const caught = action.type === "slip" ? { ...next, records: withRecord(next.records, playerId, (record) => ({ ...record, catches: record.catches + 1 })) } : next;
  return caught.played.length >= MAX_CARDS_PER_TURN ? closeTurn(caught, ctx) : caught;
}

export function onAction(state: TongueState, playerId: PlayerId, action: TongueAction, ctx: Ctx): TongueState {
  if (state.finished || action.turn !== state.turnIndex) return state;
  if (action.type !== "start") return applyCard(state, playerId, action, ctx);
  return state.phase === "ready" && playerId === state.speakerId ? startTalking(state, ctx) : state;
}

// ---------- The clock and the roster ----------

/** Time is up for the speaker to get ready: if they are away, a teammate who is here takes over. */
function readyIsOver(state: TongueState, ctx: Ctx): TongueState {
  const isHere = (id: PlayerId) => ctx.connectedIds.includes(id);
  const standIn = !isHere(state.speakerId) && state.teams[teamOnTurn(state.turnIndex)].some(isHere);
  return standIn ? callUp(state, state.turnIndex, ctx) : startTalking(state, ctx);
}

const DEADLINE_HANDLERS = {
  ready: readyIsOver,
  talk: (state, ctx) => closeTurn(playCard(state, "bell"), ctx),
  recap: (state, ctx) => callUp(state, state.turnIndex + 1, ctx),
} satisfies Record<TongueState["phase"], (state: TongueState, ctx: Ctx) => TongueState>;

export function onDeadline(state: TongueState, ctx: Ctx): TongueState {
  return state.finished ? state : DEADLINE_HANDLERS[state.phase](state, ctx);
}

/** Whether the team on turn still has somebody to speak and somebody to guess. */
function canGoOn(state: TongueState): boolean {
  const team = state.teams[teamOnTurn(state.turnIndex)];
  return team.includes(state.speakerId) && team.length > 1;
}

export function onPlayerRemoved(state: TongueState, playerId: PlayerId, ctx: Ctx): TongueState {
  if (state.finished || teamOf(state.teams, playerId) === null) return state;
  const [first, second] = state.teams;
  const left: TongueState = {
    ...state,
    teams: [first.filter((id) => id !== playerId), second.filter((id) => id !== playerId)],
    scores: withoutKey(state.scores, playerId),
    records: withoutKey(state.records, playerId),
  };
  if (left.phase === "recap" || canGoOn(left)) return left;
  return left.phase === "talk" ? closeTurn(left, ctx) : callUp(left, left.turnIndex, ctx);
}

export function onPlayersChanged(state: TongueState, ctx: Ctx): TongueState {
  return state.finished ? state : watchSpeaker(state, ctx);
}

// ---------- The rest of the definition ----------

/** Cards a bot speaker gets through before running out of ideas. */
const BOT_CARDS = 6;
/** A bot listener hears a forbidden word on every fourth card. */
const BOT_SLIP_EVERY = 4;

function botCard(view: TonguePlayerView, rng: Rng): TongueAction | null {
  const at = { turn: view.turnNumber - 1, card: view.played.length };
  if (at.card >= BOT_CARDS) return null;
  if (view.role === "listener") return at.card % BOT_SLIP_EVERY === BOT_SLIP_EVERY - 1 ? { type: "slip", ...at } : null;
  return { type: view.passesLeft > 0 && rng.int(4) === 0 ? "pass" : "guessed", ...at };
}

export function bot(view: TonguePlayerView, rng: Rng): TongueAction | null {
  if (view.role === "guesser" || view.phase === "recap") return null;
  if (view.phase === "talk") return botCard(view, rng);
  return view.role === "speaker" ? { type: "start", turn: view.turnNumber - 1 } : null;
}

function awards(state: TongueState): Award[] {
  const counts = (key: keyof PlayerRecord) => Object.fromEntries(Object.entries(state.records).map(([id, record]) => [id, record[key]]));
  return [topAward("golden-voice", counts("guessed"), 3), topAward("sharp-ears", counts("catches"), 2), topAward("big-mouth", counts("slips"), 2)].filter((award) => award !== null);
}

export const tongueTied: GameDefinition<TongueState, TongueAction, TongueHostView, TonguePlayerView, ForbiddenCardContent> = {
  id: "tongue-tied",
  name: "Tongue Tied",
  blurb: "Describe the word to your team without saying the forbidden ones.",
  minPlayers: TONGUE_MIN_PLAYERS,
  maxPlayers: TONGUE_MAX_PLAYERS,
  minutes: TONGUE_MINUTES,
  quickMinutes: () => TONGUE_QUICK_MINUTES,
  contentKind: "forbidden-words",
  itemsNeeded,
  usedContentIds: (state) => state.deck.map(({ id }) => id),
  setup,
  actionSchema: tongueActionSchema,
  onAction,
  nextDeadline: (state) => state.deadline,
  nextAfterMs: (state) => (state.phase === "recap" ? RECAP_LANDED_MS : null),
  onDeadline,
  onPlayerRemoved,
  onPlayersChanged,
  hostView: (state) => buildHostView(state),
  playerView: (state, playerId) => buildPlayerView(state, playerId),
  isOver: (state) => state.finished,
  scores: (state) => state.scores,
  bot,
  awards,
  // Everything happens out loud, and every phone has the clock: the stage only adds the score.
  noTv: true,
  canReact: (state) => state.phase === "recap",
};
