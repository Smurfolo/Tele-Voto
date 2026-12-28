// Snap Back: constants, state and view types. Everyone writes two punchlines; each prompt gets two,
// from two different players, and the rest of the room picks the better one.
import { z } from "zod";
import { duelViewSchema, myDuelSchema, type DuelState, type DuelVote, type Quip } from "@opg/sdk";

export const WRITE_MS = 90_000;
export const ROUNDS_PER_GAME = 2;
export const QUICK_ROUNDS_PER_GAME = 1;
export const ANSWER_MAX_LENGTH = 60;

export const SNAP_MIN_PLAYERS = 3;
export const SNAP_MAX_PLAYERS = 8;
export const SNAP_MINUTES = 10;
export const SNAP_QUICK_MINUTES = 5;

export const snapPhaseSchema = z.enum(["write", "vote", "reveal"]);
export type SnapPhase = z.infer<typeof snapPhaseSchema>;

export interface SnapState extends DuelState {
  phase: SnapPhase;
  /** Every prompt dealt, for all the rounds, in the order they are used. */
  prompts: Quip[];
  /** How many of them the rounds so far took. */
  promptsUsed: number;
  finished: boolean;
}

export type SnapAction = { type: "answer"; round: number; duel: number; text: string } | ({ type: "vote" } & DuelVote);

const VIEW_BASE = {
  phase: snapPhaseSchema,
  roundNumber: z.number(),
  roundCount: z.number(),
  /** 2 while the round pays double. */
  pointsMultiplier: z.number(),
  playerIds: z.array(z.string()),
  /** Who has written everything, while the room writes. */
  doneIds: z.array(z.string()),
  totals: z.record(z.string(), z.number()),
  duel: duelViewSchema.nullable(),
};

export const snapHostViewSchema = z.object(VIEW_BASE);
export type SnapHostView = z.infer<typeof snapHostViewSchema>;

export const snapTaskSchema = z.object({ duel: z.number(), prompt: z.string(), answer: z.string().nullable() });
export type SnapTask = z.infer<typeof snapTaskSchema>;

export const snapPlayerViewSchema = z.object({
  ...VIEW_BASE,
  /** This player's own prompts while the room writes; empty afterwards. */
  tasks: z.array(snapTaskSchema),
  mine: myDuelSchema.nullable(),
  myPoints: z.number().nullable(),
});
export type SnapPlayerView = z.infer<typeof snapPlayerViewSchema>;

/** The phases the room may react to. */
export function isReactPhase(phase: SnapPhase): boolean {
  return phase === "reveal";
}

