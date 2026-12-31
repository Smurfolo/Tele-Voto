// Pitch Night: constants, state and view types. Everyone writes a silly problem, invents a gadget
// for somebody else's, then has to sell a gadget they did not invent. The room invests in the best.
import { z, type ZodType } from "zod";
import type { PlayerId } from "@opg/protocol";
import { doodleSchema, MAX_STROKES_PER_DOODLE, strokeSchema, type Doodle, type GraceRestore, type Stroke } from "@opg/sdk";

export const PROBLEM_MS = 60_000;
export const DRAW_MS = 120_000;
export const PITCH_MS = 45_000;
export const QUICK_PITCH_MS = 30_000;
export const INVEST_MS = 60_000;
export const RESULT_MS = 28_000;
/** From when "Next" is on the VIP's phone: every count has landed. */
export const RESULT_LANDED_MS = 7_000;

export const PROBLEM_MAX_LENGTH = 60;
export const NAME_MAX_LENGTH = 28;
export const SUGGESTIONS_PER_PLAYER = 3;

/** What each player has to invest. */
export const TOKENS = 5;
export const POINTS_PER_TOKEN = 200;
/** For the presenter, on every token but their own. */
export const PITCH_POINTS_PER_TOKEN = 100;
export const TOP_BONUS = 500;

export const PITCH_MIN_PLAYERS = 3;
export const PITCH_MAX_PLAYERS = 8;
export const PITCH_MINUTES = 10;
export const PITCH_QUICK_MINUTES = 7;

export const pitchPhaseSchema = z.enum(["problem", "draw", "pitch", "invest", "result"]);
export type PitchPhase = z.infer<typeof pitchPhaseSchema>;

export interface Invention {
  problem: string;
  /** Who wrote the problem. */
  problemBy: PlayerId;
  inventorId: PlayerId;
  name: string;
  doodle: Doodle;
  done: boolean;
  /** Picked as its pitch starts. */
  presenterId: PlayerId | null;
}

/** How one invention did. */
export interface Funding {
  tokens: number;
  /** Tokens each backer put in. */
  backers: Record<PlayerId, number>;
}

export interface PitchState {
  phase: PitchPhase;
  playerIds: PlayerId[];
  pitchMs: number;
  /** Ready-made problems for whoever cannot think of one. */
  suggestions: Record<PlayerId, string[]>;
  suggestionIds: string[];
  problems: Record<PlayerId, string>;
  /** Seats in a ring: each player invents for the one before them. */
  ring: PlayerId[];
  inventions: Invention[];
  pitchIndex: number;
  /** Tokens each player put on each invention, by its place in `inventions`. */
  investments: Record<PlayerId, number[]>;
  funding: Funding[] | null;
  points: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  finished: boolean;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
}

export type PitchAction =
  | { type: "problem"; text: string }
  | { type: "strokes"; from: number; strokes: Stroke[] }
  | { type: "truncate"; from: number; to: number }
  | { type: "name"; name: string }
  | { type: "done"; name: string }
  | { type: "pitch-done"; pitch: number }
  | { type: "invest"; tokens: number[] };

const nameSchema = z.string().max(200).trim().max(NAME_MAX_LENGTH);

export const pitchActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("problem"), text: z.string().max(200).trim().min(1).max(PROBLEM_MAX_LENGTH) }),
  z.object({ type: z.literal("strokes"), from: z.int().min(0), strokes: z.array(strokeSchema).min(1).max(MAX_STROKES_PER_DOODLE) }),
  z.object({ type: z.literal("truncate"), from: z.int().min(0), to: z.int().min(0) }),
  z.object({ type: z.literal("name"), name: nameSchema }),
  z.object({ type: z.literal("done"), name: nameSchema }),
  z.object({ type: z.literal("pitch-done"), pitch: z.int().min(0).max(15) }),
  z.object({ type: z.literal("invest"), tokens: z.array(z.int().min(0).max(TOKENS)).min(1).max(PITCH_MAX_PLAYERS) }),
]) satisfies ZodType<PitchAction>;

// ---------- Views ----------

const fundingSchema = z.object({ tokens: z.number(), backers: z.record(z.string(), z.number()) });

export const inventionViewSchema = z.object({
  /** Its place in the order they were pitched. */
  slot: z.number(),
  problem: z.string(),
  /** Empty when its inventor never named it. */
  name: z.string(),
  doodle: doodleSchema,
  presenterId: z.string().nullable(),
  /** Null until the result: the pitch is blind. */
  inventorId: z.string().nullable(),
  funding: fundingSchema.nullable(),
});
export type InventionView = z.infer<typeof inventionViewSchema>;

const VIEW_BASE = {
  phase: pitchPhaseSchema,
  playerIds: z.array(z.string()),
  /** Who is done with the phase. */
  doneIds: z.array(z.string()),
  pitchNumber: z.number(),
  pitchCount: z.number(),
  presenterId: z.string().nullable(),
  totals: z.record(z.string(), z.number()),
};

export const pitchHostViewSchema = z.object({
  ...VIEW_BASE,
  /** The one on stage while it is pitched, then all of them, the best funded first at the end. */
  inventions: z.array(inventionViewSchema),
});
export type PitchHostView = z.infer<typeof pitchHostViewSchema>;

export const drawTaskSchema = z.object({
  problem: z.string(),
  problemBy: z.string(),
  name: z.string(),
  /** How many strokes the room holds, for a pad that comes back. */
  strokeCount: z.number(),
  done: z.boolean(),
});
export type DrawTask = z.infer<typeof drawTaskSchema>;

export const offerSchema = z.object({
  /** Its place in the "invest" action. */
  slot: z.number(),
  problem: z.string(),
  name: z.string(),
  isMine: z.boolean(),
  /** A small copy of the drawing, only while this player still has to choose. */
  thumbnail: doodleSchema.nullable(),
  /** Null until the result. */
  tokens: z.number().nullable(),
});
export type Offer = z.infer<typeof offerSchema>;

export const pitchPlayerViewSchema = z.object({
  ...VIEW_BASE,
  suggestions: z.array(z.string()),
  myProblem: z.string().nullable(),
  task: drawTaskSchema.nullable(),
  /** This player is the one selling. */
  isPresenter: z.boolean(),
  /** The invention on stage while it is pitched, without its drawing: that is on the TV. */
  onStage: z.object({ problem: z.string(), name: z.string(), isMine: z.boolean() }).nullable(),
  /** What this player can invest in, or how it all went. */
  offers: z.array(offerSchema),
  myInvestment: z.array(z.number()).nullable(),
  myPoints: z.number().nullable(),
});
export type PitchPlayerView = z.infer<typeof pitchPlayerViewSchema>;

/** The phases the room may react to. */
export function isReactPhase(phase: PitchPhase): boolean {
  return phase === "pitch" || phase === "result";
}
