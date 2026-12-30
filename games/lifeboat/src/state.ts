// Lifeboat: constants, state and view types. The ship is sinking. A wrong answer puts you in the
// water, a quick challenge can put you back on deck, and the last questions are a race to the boat.
// Fail to get back twice and you are a shark, hunting whoever is still running.
import { z } from "zod";
import type { GraceRestore } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";

export const QUESTION_MS = 25_000;
export const REVEAL_MS = 12_000;
export const REVEAL_LANDED_MS = 1_500;
export const CHALLENGE_MS = 24_000;
export const RESCUE_MS = 12_000;
export const BOAT_MS = 14_000;

export const SEA_QUESTIONS = 8;
export const QUICK_SEA_QUESTIONS = 5;
export const RACE_QUESTIONS = 5;
export const QUICK_RACE_QUESTIONS = 4;
export const OPTIONS_PER_QUESTION = 4;

/** Steps to the lifeboat, and where everyone starts: the deck is ahead, and the sharks are behind. */
export const RACE_GOAL = 5;
export const QUICK_RACE_GOAL = 4;
export const RACE_STARTS = { deck: 2, water: 1, shark: 0 };
/** Challenges lost in a row before a swimmer turns into a shark. */
export const MISSES_TO_SHARK = 2;

export const DECK_POINTS = 100;
export const WATER_POINTS = 50;
export const RESCUE_POINTS = 50;
export const SABOTAGE_POINTS = 50;
export const BITE_POINTS = 100;
export const SAVED_POINTS = 500;

/** The warning before the shoal, how long it is on screen, and how long each signal of the sequence is. */
export const SHOAL_LEAD_MS = 3_000;
export const SHOAL_SHOWN_MS = 6_000;
export const SIGNAL_LEAD_MS = 1_500;
export const SIGNAL_MS = 1_000;
export const SIGNAL_COUNT = 4;
export const SEQUENCE_LENGTH = 6;
export const MAX_GUESS = 999;
export const MAX_HOLD_MS = 60_000;

/** How many ropes and crates there are, and how many swimmers one crate keeps afloat. */
export const SPOT_COUNTS = { ropes: 4, crates: 6 };
export const CRATE_HOLDS = 2;
/** How long the buoy has to be held, and how many waves each dry player can send at it. */
export const STEADY_MS = 10_000;
export const WAVES_EACH = 3;

export const LIFEBOAT_MIN_PLAYERS = 3;
export const LIFEBOAT_MAX_PLAYERS = 8;
export const LIFEBOAT_MINUTES = 12;
export const LIFEBOAT_QUICK_MINUTES = 7;

export const lifeboatPhaseSchema = z.enum(["question", "reveal", "challenge", "rescue", "boat"]);
export type LifeboatPhase = z.infer<typeof lifeboatPhaseSchema>;

export const challengeTypeSchema = z.enum(["shoal", "signals", "breath", "ropes", "crates", "steady"]);
export type ChallengeType = z.infer<typeof challengeTypeSchema>;

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  /** Index into `options`. */
  correct: number;
  source: string;
}

/** Where one fish is drawn, in percent of the water, and which way it swims. */
const fishSchema = z.object({ x: z.number(), y: z.number(), size: z.number(), left: z.boolean() });
export type Fish = z.infer<typeof fishSchema>;

export type Challenge =
  | { type: "shoal"; startedAt: number; fish: Fish[] }
  | { type: "signals"; startedAt: number; sequence: number[] }
  | { type: "breath"; startedAt: number; targetMs: number }
  /** Where the trap is: empty until the challenge closes. */
  | { type: "ropes" | "crates"; startedAt: number; traps: number[] }
  | { type: "steady"; startedAt: number };

/** What a swimmer did: a number of fish, the signals they tapped, a time held, or the spot they chose. */
export type Attempt = number[];

export interface PlayerTally {
  right: number;
  dips: number;
  rescues: number;
  sabotages: number;
  bites: number;
}

/** A shark that caught someone, and who: they swap places. */
const biteSchema = z.object({ shark: z.string(), prey: z.string() });
export type Bite = z.infer<typeof biteSchema>;

export interface LifeboatState {
  phase: LifeboatPhase;
  playerIds: PlayerId[];
  questions: QuizQuestion[];
  questionIndex: number;
  /** How many of the questions come before the race. */
  seaCount: number;
  goal: number;
  /** The option each player tapped. */
  picks: Record<PlayerId, number>;
  overboard: PlayerId[];
  sharks: PlayerId[];
  /** Who the last challenge turned into sharks. */
  turned: PlayerId[];
  /** Challenges lost in a row by each swimmer. */
  misses: Record<PlayerId, number>;
  /** Who the question on screen just knocked into the water. */
  fallen: PlayerId[];
  challengeOrder: ChallengeType[];
  challengesPlayed: number;
  challenge: Challenge | null;
  attempts: Record<PlayerId, Attempt>;
  /** What each dry player did against the swimmers: the spot they chose, or the waves they sent. */
  sabotage: Record<PlayerId, number[]>;
  /** Whose sabotage worked. */
  saboteurs: PlayerId[];
  rescued: PlayerId[];
  /** Steps towards the lifeboat, once the race is on. */
  steps: Record<PlayerId, number>;
  bites: Bite[];
  saved: PlayerId[];
  gained: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  tallies: Record<PlayerId, PlayerTally>;
  /** Picks the captain's lines, so two games in a row do not sound the same. */
  mood: number;
  finished: boolean;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
}

export type LifeboatAction =
  | { type: "pick"; question: number; option: number }
  | { type: "attempt"; question: number; value: Attempt }
  | { type: "sabotage"; question: number; spot: number };

const VIEW_BASE = {
  phase: lifeboatPhaseSchema,
  isRace: z.boolean(),
  /** Counted within the sea or within the race. */
  questionNumber: z.number(),
  questionCount: z.number(),
  /** Which question an action is about. */
  questionIndex: z.number(),
  prompt: z.string(),
  options: z.array(z.string()),
  /** Null until the reveal. */
  correct: z.number().nullable(),
  source: z.string().nullable(),
  picks: z.record(z.string(), z.number()).nullable(),
  /** Who has done what the phase asks. */
  doneIds: z.array(z.string()),
  playerIds: z.array(z.string()),
  overboard: z.array(z.string()),
  sharks: z.array(z.string()),
  turned: z.array(z.string()),
  fallen: z.array(z.string()),
  steps: z.record(z.string(), z.number()),
  goal: z.number(),
  bites: z.array(biteSchema),
  /** What the swimmers did, once the challenge is over. */
  attempts: z.record(z.string(), z.array(z.number())).nullable(),
  /** What a perfect attempt was, or where the traps were, once the challenge is over. */
  target: z.array(z.number()).nullable(),
  /** Waves sent at the swimmers so far. */
  waves: z.number(),
  saboteurs: z.array(z.string()),
  rescued: z.array(z.string()),
  saved: z.array(z.string()),
  totals: z.record(z.string(), z.number()),
  mood: z.number(),
};

const hostChallengeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("shoal"), startedAt: z.number(), fish: z.array(fishSchema) }),
  z.object({ type: z.literal("signals"), startedAt: z.number(), sequence: z.array(z.number()) }),
  z.object({ type: z.literal("breath"), startedAt: z.number(), targetMs: z.number() }),
  z.object({ type: z.enum(["ropes", "crates"]), startedAt: z.number(), traps: z.array(z.number()) }),
  z.object({ type: z.literal("steady"), startedAt: z.number() }),
]);

export const lifeboatHostViewSchema = z.object({ ...VIEW_BASE, challenge: hostChallengeSchema.nullable() });
export type LifeboatHostView = z.infer<typeof lifeboatHostViewSchema>;

/** A phone is told what to do, never how many fish there are or which signals flash. */
const phoneChallengeSchema = z.object({
  type: challengeTypeSchema,
  targetMs: z.number().nullable(),
  /** How many spots a dry player may sabotage; null in a challenge they only watch. */
  sabotage: z.number().nullable(),
});

export const lifeboatPlayerViewSchema = z.object({
  ...VIEW_BASE,
  challenge: phoneChallengeSchema.nullable(),
  myPick: z.number().nullable(),
  myAttempt: z.array(z.number()).nullable(),
  isOverboard: z.boolean(),
  /** How many times this player has sabotaged the challenge on screen. */
  mySabotages: z.number(),
  myPoints: z.number().nullable(),
});
export type LifeboatPlayerView = z.infer<typeof lifeboatPlayerViewSchema>;

/** The phases the room may react to. */
export function isReactPhase(phase: LifeboatPhase): boolean {
  return phase === "reveal" || phase === "rescue" || phase === "boat";
}
