// Stolen Words: constants, state and view types. The room answers harmless questions, then everyone
// has to answer something awkward using only words the others wrote. The answers meet in duels.
import { z } from "zod";
import type { PlayerId } from "@opg/protocol";
import { duelViewSchema, myDuelSchema, type DuelState, type DuelVote, type Scrap } from "@opg/sdk";

export const COLLECT_MS = 90_000;
export const COMPOSE_MS = 120_000;
export const ROUNDS_PER_GAME = 2;
export const QUICK_ROUNDS_PER_GAME = 1;
/** How many openers each player answers in a round. */
export const OPENERS_PER_PLAYER = 3;
export const REPLY_MAX_LENGTH = 80;
/** A composed answer: at most this many tiles, and this many characters. */
export const MAX_TILES = 14;
export const COMPOSED_MAX_LENGTH = 90;
/** Words from other players, and small words, on one player's board for one prompt. */
export const STOLEN_TILES = 24;
export const GLUE_TILES = 10;
/** Longer words would not fit a tile. */
export const WORD_MAX_LENGTH = 16;

export const STOLEN_MIN_PLAYERS = 3;
export const STOLEN_MAX_PLAYERS = 8;
export const STOLEN_MINUTES = 14;
export const STOLEN_QUICK_MINUTES = 7;

export const stolenPhaseSchema = z.enum(["collect", "compose", "vote", "reveal"]);
export type StolenPhase = z.infer<typeof stolenPhaseSchema>;

/** One word to build with. `by` is null for a small word that is nobody's. */
export interface Tile {
  text: string;
  by: PlayerId | null;
}

/** A harmless question in one player's hands. */
export interface Opener {
  playerId: PlayerId;
  question: string;
  reply: string | null;
}

export interface StolenState extends DuelState {
  phase: StolenPhase;
  scraps: Scrap[];
  scrapsUsed: number;
  openers: Opener[];
  /** For each duel, the board of tiles each of its two authors builds from. Empty until "compose". */
  boards: Array<[Tile[], Tile[]]>;
  finished: boolean;
}

export type StolenAction =
  | { type: "reply"; round: number; opener: number; text: string }
  | { type: "compose"; round: number; duel: number; tiles: number[] }
  | ({ type: "vote" } & DuelVote);

const VIEW_BASE = {
  phase: stolenPhaseSchema,
  roundNumber: z.number(),
  roundCount: z.number(),
  /** 2 while the round pays double. */
  pointsMultiplier: z.number(),
  playerIds: z.array(z.string()),
  /** Who is done with the phase, while the room writes. */
  doneIds: z.array(z.string()),
  totals: z.record(z.string(), z.number()),
  duel: duelViewSchema.nullable(),
};

export const stolenHostViewSchema = z.object(VIEW_BASE);
export type StolenHostView = z.infer<typeof stolenHostViewSchema>;

export const openerTaskSchema = z.object({ opener: z.number(), question: z.string(), reply: z.string().nullable() });
export type OpenerTask = z.infer<typeof openerTaskSchema>;

export const composeTaskSchema = z.object({
  duel: z.number(),
  prompt: z.string(),
  /** The words on this player's board. Whose they are stays out of it until the reveal. */
  words: z.array(z.string()),
  answer: z.string().nullable(),
});
export type ComposeTask = z.infer<typeof composeTaskSchema>;

export const stolenPlayerViewSchema = z.object({
  ...VIEW_BASE,
  openers: z.array(openerTaskSchema),
  tasks: z.array(composeTaskSchema),
  mine: myDuelSchema.nullable(),
  myPoints: z.number().nullable(),
});
export type StolenPlayerView = z.infer<typeof stolenPlayerViewSchema>;

/** The phases the room may react to. */
export function isReactPhase(phase: StolenPhase): boolean {
  return phase === "reveal";
}
