// Two anonymous answers to one prompt, side by side: the room votes, then sees who wrote which.
// The dealing, the vote, the points and the views, shared by every game that ends in duels. A game
// keeps its own phases before the duels and says what comes after the last one.
import { z } from "zod";
import type { Award, PlayerId, RoomOptions } from "@opg/protocol";
import { topAward } from "./awards";
import { roundMultiplier } from "./final-round";
import { everyoneDone, graceDeadline, type GraceRestore, type PhaseWait } from "./grace";
import { addPoints, withoutKey } from "./player-records";
import { inputMs, revealMs } from "./room-options";
import type { Rng } from "./types";

export const DUEL_VOTE_MS = 25_000;
/** How long the stage holds an answer nobody can vote on, because it stands alone or nobody is free to. */
export const DUEL_UNOPPOSED_MS = 5_000;
/** The breath between the last vote and the reveal. */
export const DUEL_LAST_VOTE_MS = 1_200;
export const DUEL_REVEAL_MS = 22_000;
/** The reveal has said everything by now, so the room may vote to move on. */
export const DUEL_REVEAL_LANDED_MS = 6_000;
/** Shared out between the two sides by their votes. */
export const DUEL_POINTS = 1000;
/** On top, for taking every vote of at least two. */
export const DUEL_SWEEP_BONUS = 250;
/** For the only answer of a duel, which nobody has to vote on. */
export const DUEL_WALKOVER_POINTS = 500;
/** For each word a player lent to the winning answer. */
export const DUEL_LENDER_POINTS = 50;

export type DuelSide = 0 | 1;

export interface Duel {
  prompt: string;
  /** One author a side. */
  authorIds: [PlayerId, PlayerId];
  /** Null until it is in, and for good when it never came. */
  answers: [string | null, string | null];
  /** How many of each side's words came from whom, in a game where answers are built from others' words. */
  lenders?: [Record<PlayerId, number>, Record<PlayerId, number>];
  /** In such a game, whose each word of each side's answer was, in order; null for nobody's. */
  wordsBy?: [(PlayerId | null)[], (PlayerId | null)[]];
}

export const duelOutcomeSchema = z.enum(["won", "tie", "walkover", "no-votes"]);
export type DuelOutcome = z.infer<typeof duelOutcomeSchema>;

const sideSchema = z.union([z.literal(0), z.literal(1)]);

/** A closed vote, frozen: a kick during the reveal never changes it. */
export const duelRevealSchema = z.object({
  authorIds: z.tuple([z.string(), z.string()]),
  /** Who voted for each side, in roster order. */
  voterIds: z.tuple([z.array(z.string()), z.array(z.string())]),
  outcome: duelOutcomeSchema,
  winner: sideSchema.nullable(),
  /** The winner took every vote, and there were at least two. */
  sweep: z.boolean(),
  /** Whose words the winning answer was built from. Empty in a game without lenders. */
  lenderIds: z.array(z.string()),
});
export type DuelReveal = z.infer<typeof duelRevealSchema>;

/** The part of a game's state the duels keep. */
export interface DuelState {
  phase: string;
  playerIds: PlayerId[];
  roundIndex: number;
  roundCount: number;
  /** This round's duels, in the order they go on stage. */
  duels: Duel[];
  duelIndex: number;
  votes: Record<PlayerId, DuelSide>;
  reveal: DuelReveal | null;
  pointsThisRound: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
  /** Every closed duel so far, for the awards. */
  history: DuelReveal[];
}

interface DuelContext {
  now: number;
  connectedIds: readonly PlayerId[];
  options?: RoomOptions;
}

/**
 * One duel per player, dealt in a ring: everyone writes for two of them, against two different
 * people when at least three play. Needs as many prompts as players and gives as many duels as it
 * is handed prompts for. A lone player has nobody to face, so there is no duel.
 */
export function dealDuels(order: readonly PlayerId[], prompts: readonly { prompt: string }[]): Duel[] {
  if (order.length < 2) return [];
  return prompts.slice(0, order.length).flatMap(({ prompt }, index) => {
    const first = order[index];
    const second = order[(index + 1) % order.length];
    if (first === undefined || second === undefined) return [];
    return [{ prompt, authorIds: [first, second], answers: [null, null] } satisfies Duel];
  });
}

/** The side this player writes for in a duel, or null when it is not theirs. */
export function sideOf(duel: Pick<Duel, "authorIds">, playerId: PlayerId): DuelSide | null {
  if (duel.authorIds[0] === playerId) return 0;
  return duel.authorIds[1] === playerId ? 1 : null;
}

/** The duels with one side's answer filled in, or null when it is not this player's to fill, or already is. */
export function answerDuel(duels: readonly Duel[], index: number, playerId: PlayerId, answer: string): Duel[] | null {
  const duel = duels[index];
  const side = duel === undefined ? null : sideOf(duel, playerId);
  if (duel === undefined || side === null || duel.answers[side] !== null) return null;
  const answers: Duel["answers"] = side === 0 ? [answer, duel.answers[1]] : [duel.answers[0], answer];
  return duels.map((each, at) => (at === index ? { ...duel, answers } : each));
}

/** Whether every duel this player writes for has their answer. */
export function hasAnsweredDuels(duels: readonly Duel[], playerId: PlayerId): boolean {
  return duels.every((duel) => {
    const side = sideOf(duel, playerId);
    return side === null || duel.answers[side] !== null;
  });
}

function hasBothAnswers(duel: Duel): boolean {
  return duel.answers[0] !== null && duel.answers[1] !== null;
}

/** Everyone but the two authors, once there is something to choose between. */
function votersOf(state: DuelState, duel: Duel): PlayerId[] {
  return hasBothAnswers(duel) ? state.playerIds.filter((id) => sideOf(duel, id) === null) : [];
}

/** The vote waits for its voters. The authors are done, so a table left with only them still counts. */
function voteWait(state: DuelState, duel: Duel): PhaseWait {
  const voterIds = votersOf(state, duel);
  return { playerIds: state.playerIds, isDone: (id) => state.votes[id] !== undefined || !voterIds.includes(id) };
}

/** What a duel in this round multiplies its points by. */
export function duelMultiplier(state: Pick<DuelState, "roundIndex" | "roundCount">): number {
  // A one-round game has nothing to build up to, so it never doubles.
  return state.roundCount < 2 ? 1 : roundMultiplier({ number: state.roundIndex + 1, count: state.roundCount });
}

function votesFor(state: DuelState, duel: Duel, side: DuelSide): PlayerId[] {
  return votersOf(state, duel).filter((id) => state.votes[id] === side);
}

function outcomeOf(duel: Duel, counts: readonly [number, number]): Pick<DuelReveal, "outcome" | "winner"> {
  if (duel.answers[0] === null) return { outcome: "walkover", winner: 1 };
  if (duel.answers[1] === null) return { outcome: "walkover", winner: 0 };
  if (counts[0] === counts[1]) return { outcome: counts[0] === 0 ? "no-votes" : "tie", winner: null };
  return { outcome: "won", winner: counts[0] > counts[1] ? 0 : 1 };
}

function lendersOf(duel: Duel, winner: DuelSide | null): Record<PlayerId, number> {
  return winner === null ? {} : (duel.lenders?.[winner] ?? {});
}

function revealOf(state: DuelState, duel: Duel): DuelReveal {
  const voterIds: DuelReveal["voterIds"] = [votesFor(state, duel, 0), votesFor(state, duel, 1)];
  const counts: [number, number] = [voterIds[0].length, voterIds[1].length];
  const { outcome, winner } = outcomeOf(duel, counts);
  const lent = lendersOf(duel, winner);
  return {
    authorIds: duel.authorIds,
    voterIds,
    outcome,
    winner,
    sweep: outcome === "won" && Math.min(...counts) === 0 && Math.max(...counts) >= 2,
    lenderIds: Object.keys(lent),
  };
}

function sidePoints(reveal: DuelReveal, side: DuelSide): number {
  if (reveal.outcome === "walkover") return reveal.winner === side ? DUEL_WALKOVER_POINTS : 0;
  const total = reveal.voterIds[0].length + reveal.voterIds[1].length;
  if (total === 0) return 0;
  const bonus = reveal.sweep && reveal.winner === side ? DUEL_SWEEP_BONUS : 0;
  return Math.round((DUEL_POINTS * reveal.voterIds[side].length) / total) + bonus;
}

function duelPoints(state: DuelState, duel: Duel, reveal: DuelReveal): Record<PlayerId, number> {
  const lent = lendersOf(duel, reveal.winner);
  const multiplier = duelMultiplier(state);
  const earned = (id: PlayerId): number => {
    const side = sideOf(duel, id);
    return (side === null ? 0 : sidePoints(reveal, side)) + (lent[id] ?? 0) * DUEL_LENDER_POINTS;
  };
  return Object.fromEntries(state.playerIds.map((id) => [id, earned(id) * multiplier]));
}

/** Closes the vote on the duel on stage: who won, who wrote what, and the points. */
export function closeDuel<S extends DuelState>(state: S, ctx: DuelContext): S {
  const duel = state.duels[state.duelIndex];
  if (duel === undefined) return state;
  const reveal = revealOf(state, duel);
  const pointsThisRound = duelPoints(state, duel, reveal);
  return {
    ...state,
    phase: "reveal",
    reveal,
    pointsThisRound,
    scores: addPoints(state.scores, pointsThisRound),
    history: [...state.history, reveal],
    deadline: ctx.now + revealMs(DUEL_REVEAL_MS, ctx),
  };
}

/** Ends the vote when a kick left nobody to wait for; otherwise runs its grace clock. */
export function settleDuel<S extends DuelState>(state: S, ctx: DuelContext): S {
  const duel = state.duels[state.duelIndex];
  if (state.phase !== "vote" || duel === undefined) return state;
  const wait = voteWait(state, duel);
  return everyoneDone(wait) ? closeDuel(state, ctx) : graceDeadline(state, wait, ctx);
}

/** Only the grace clock: for a connection that flipped, which never ends a vote by itself. */
export function watchDuel<S extends DuelState>(state: S, ctx: DuelContext): S {
  const duel = state.duels[state.duelIndex];
  return state.phase !== "vote" || duel === undefined ? state : graceDeadline(state, voteWait(state, duel), ctx);
}

/**
 * Puts the first duel at or after `from` that has an answer on stage, or gives null when the round
 * has none left. Every duel passes through the vote, so its reveal always comes as a phase of its own.
 */
export function openDuel<S extends DuelState>(state: S, from: number, ctx: DuelContext): S | null {
  const duelIndex = state.duels.findIndex((duel, index) => index >= from && duel.answers.some((answer) => answer !== null));
  if (duelIndex === -1) return null;
  const opened = { ...state, phase: "vote", duelIndex, votes: {}, reveal: null, pointsThisRound: {} };
  const isContested = state.duels.some((duel, index) => index === duelIndex && votersOf(opened, duel).length > 0);
  return watchDuel({ ...opened, deadline: ctx.now + (isContested ? inputMs(DUEL_VOTE_MS, ctx) : DUEL_UNOPPOSED_MS) }, ctx);
}

/** A vote names its round and duel, so one that arrives late never lands on the next. */
export type DuelVote = {
  round: number;
  duel: number;
  side: DuelSide;
};

export const duelVoteSchema = z.object({
  type: z.literal("vote"),
  round: z.number().int().min(0).max(9),
  duel: z.number().int().min(0).max(15),
  side: sideSchema,
});

function isOnStage(state: DuelState, vote: DuelVote): boolean {
  return state.phase === "vote" && vote.round === state.roundIndex && vote.duel === state.duelIndex;
}

export function castDuelVote<S extends DuelState>(state: S, playerId: PlayerId, vote: DuelVote, ctx: DuelContext): S {
  const duel = state.duels[state.duelIndex];
  if (duel === undefined || !isOnStage(state, vote)) return state;
  if (state.votes[playerId] !== undefined || !votersOf(state, duel).includes(playerId)) return state;
  const voted = { ...state, votes: { ...state.votes, [playerId]: vote.side } };
  if (!everyoneDone(voteWait(voted, duel))) return watchDuel(voted, ctx);
  const soon = ctx.now + DUEL_LAST_VOTE_MS;
  return { ...voted, deadline: Math.min(voted.deadline ?? soon, soon) };
}

/**
 * The state without a player who was kicked. What they wrote stays on the ballot, and pays nobody.
 * Follow it with the settling of the phase they left.
 */
export function withoutDuelPlayer<S extends DuelState>(state: S, playerId: PlayerId): S {
  return {
    ...state,
    playerIds: state.playerIds.filter((id) => id !== playerId),
    scores: withoutKey(state.scores, playerId),
    pointsThisRound: withoutKey(state.pointsThisRound, playerId),
    votes: state.phase === "vote" ? withoutKey(state.votes, playerId) : state.votes,
  };
}

// ---------- Views ----------

/** The duel on stage as every screen may see it: no names before the reveal. */
export const duelViewSchema = z.object({
  round: z.number(),
  index: z.number(),
  /** This duel's place among the round's, from 1, and how many there are. */
  number: z.number(),
  count: z.number(),
  prompt: z.string(),
  answers: z.tuple([z.string().nullable(), z.string().nullable()]),
  votedIds: z.array(z.string()),
  voterCount: z.number(),
  reveal: duelRevealSchema.nullable(),
  /** What the reveal on stage paid; null before it. */
  points: z.record(z.string(), z.number()).nullable(),
  /** Whose each word was, from the reveal on. Null in a game without lenders. */
  wordsBy: z.tuple([z.array(z.string().nullable()), z.array(z.string().nullable())]).nullable(),
});
export type DuelView = z.infer<typeof duelViewSchema>;

/** What one phone adds to it. */
export const myDuelSchema = z.object({
  /** The side this player wrote, or null when they are voting. */
  mySide: sideSchema.nullable(),
  myVote: sideSchema.nullable(),
});
export type MyDuel = z.infer<typeof myDuelSchema>;

/** A bot's vote: either side, once, on a duel that is open to it. */
export function pickDuelVote(duel: DuelView | null, mine: MyDuel | null, rng: Rng): ({ type: "vote" } & DuelVote) | null {
  if (duel === null || mine === null || duel.reveal !== null || duel.voterCount === 0) return null;
  if (mine.mySide !== null || mine.myVote !== null) return null;
  return { type: "vote", round: duel.round, duel: duel.index, side: rng.pick([0, 1]) };
}

function isStaged(state: DuelState): boolean {
  return state.phase === "vote" || state.phase === "reveal";
}

export function duelView(state: DuelState): DuelView | null {
  const duel = state.duels[state.duelIndex];
  if (!isStaged(state) || duel === undefined) return null;
  const voters = votersOf(state, duel);
  return {
    round: state.roundIndex,
    index: state.duelIndex,
    number: state.duelIndex + 1,
    count: state.duels.length,
    prompt: duel.prompt,
    answers: duel.answers,
    votedIds: voters.filter((id) => state.votes[id] !== undefined),
    voterCount: voters.length,
    reveal: state.reveal,
    points: state.phase === "reveal" ? state.pointsThisRound : null,
    wordsBy: state.phase === "reveal" ? (duel.wordsBy ?? null) : null,
  };
}

export function myDuel(state: DuelState, playerId: PlayerId): MyDuel | null {
  const duel = state.duels[state.duelIndex];
  if (!isStaged(state) || duel === undefined) return null;
  return { mySide: sideOf(duel, playerId), myVote: state.votes[playerId] ?? null };
}

// ---------- Awards ----------

const SWEEPS_FOR_AWARD = 1;
const VOTES_FOR_AWARD = 3;
const EYES_FOR_AWARD = 3;

function bump(counts: Record<PlayerId, number>, id: PlayerId, by: number): void {
  counts[id] = (counts[id] ?? 0) + by;
}

/** Who swept their duels, who took the most votes, and who kept voting for the winner. */
export function duelAwards(state: Pick<DuelState, "history" | "playerIds">): Award[] {
  const sweeps: Record<PlayerId, number> = {};
  const votes: Record<PlayerId, number> = {};
  const eyes: Record<PlayerId, number> = {};
  for (const { authorIds, voterIds, winner, sweep } of state.history) {
    bump(votes, authorIds[0], voterIds[0].length);
    bump(votes, authorIds[1], voterIds[1].length);
    if (winner === null) continue;
    if (sweep) bump(sweeps, authorIds[winner], 1);
    for (const id of voterIds[winner]) bump(eyes, id, 1);
  }
  const here = (counts: Record<PlayerId, number>) => Object.fromEntries(Object.entries(counts).filter(([id]) => state.playerIds.includes(id)));
  return [
    topAward("sweeper", here(sweeps), SWEEPS_FOR_AWARD),
    topAward("crowd-pleaser", here(votes), VOTES_FOR_AWARD),
    topAward("good-eye", here(eyes), EYES_FOR_AWARD),
  ].filter((award): award is Award => award !== null);
}
