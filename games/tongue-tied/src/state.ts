// Tongue Tied: constants, state and view types. Two teams take turns: one player describes words to
// their own team out loud, and the other team listens for the words the card forbids.
import { z } from "zod";
import type { PlayerId } from "@opg/protocol";
import type { ForbiddenCard, GraceRestore } from "@opg/sdk";

/** How long the next speaker has to get ready before their turn starts without asking. */
export const READY_MS = 25_000;
export const TALK_MS = 60_000;
export const RECAP_MS = 20_000;
/** When the recap has said everything, and the room may vote it on. */
export const RECAP_LANDED_MS = 2500;

/** As many as the largest team, so everybody speaks at least once. */
export const TURNS_PER_TEAM = 4;
export const QUICK_TURNS_PER_TEAM = 2;
/** More than a team gets through on average; one that outruns the deck meets its first cards again. */
export const CARDS_PER_TURN = 10;
/** A turn that gets this far ends there: the recap has room for no more. */
export const MAX_CARDS_PER_TURN = 16;
export const PASSES_PER_TURN = 3;
export const CARD_POINTS = 200;

/** Two teams of two: with fewer, somebody would describe to nobody. */
export const TONGUE_MIN_PLAYERS = 4;
export const TONGUE_MAX_PLAYERS = 8;
export const TONGUE_MINUTES = 14;
export const TONGUE_QUICK_MINUTES = 7;

export const tonguePhaseSchema = z.enum(["ready", "talk", "recap"]);
export type TonguePhase = z.infer<typeof tonguePhaseSchema>;

/** How a card left the table: guessed, lost to a forbidden word, passed on, or still there at the bell. */
export const outcomeSchema = z.enum(["guessed", "slip", "pass", "bell"]);
export type Outcome = z.infer<typeof outcomeSchema>;

export const playedCardSchema = z.object({ word: z.string(), outcome: outcomeSchema });
export type PlayedCard = z.infer<typeof playedCardSchema>;

export const teamIndexSchema = z.union([z.literal(0), z.literal(1)]);
export type TeamIndex = z.infer<typeof teamIndexSchema>;

/** What a player has done so far, for whose turn it is and for the awards. */
export interface PlayerRecord {
  turns: number;
  /** Words their team guessed while they spoke. */
  guessed: number;
  /** Forbidden words they were caught saying. */
  slips: number;
  /** Forbidden words they caught. */
  catches: number;
}

export interface TongueState {
  phase: TonguePhase;
  teams: [PlayerId[], PlayerId[]];
  teamScores: [number, number];
  turnIndex: number;
  turnCount: number;
  speakerId: PlayerId;
  deck: ForbiddenCard[];
  /** How many cards have left the deck in the whole game; the next one is on the table in "talk". */
  drawn: number;
  /** This turn's cards, in order. */
  played: PlayedCard[];
  records: Record<PlayerId, PlayerRecord>;
  /** What the turn earned each team, once it is over. */
  gained: [number, number] | null;
  scores: Record<PlayerId, number>;
  finished: boolean;
  deadline: number | null;
  graceRestore?: GraceRestore | undefined;
}

export type TongueAction =
  | { type: "start"; turn: number }
  | { type: "guessed"; turn: number; card: number }
  | { type: "pass"; turn: number; card: number }
  | { type: "slip"; turn: number; card: number };

const teamViewSchema = z.object({ playerIds: z.array(z.string()), score: z.number() });
export type TeamView = z.infer<typeof teamViewSchema>;

const VIEW_BASE = {
  phase: tonguePhaseSchema,
  turnNumber: z.number(),
  turnCount: z.number(),
  /** The team that guesses this turn. */
  team: teamIndexSchema,
  speakerId: z.string(),
  teams: z.tuple([teamViewSchema, teamViewSchema]),
  played: z.array(playedCardSchema),
  passesLeft: z.number(),
  gained: z.tuple([z.number(), z.number()]).nullable(),
  totals: z.record(z.string(), z.number()),
};

export const tongueHostViewSchema = z.object(VIEW_BASE);
export type TongueHostView = z.infer<typeof tongueHostViewSchema>;

/** What a player does this turn: describe, guess, or listen for forbidden words. */
export const roleSchema = z.enum(["speaker", "guesser", "listener"]);
export type Role = z.infer<typeof roleSchema>;

export const tonguePlayerViewSchema = z.object({
  ...VIEW_BASE,
  role: roleSchema,
  myTeam: teamIndexSchema,
  /** The card on the table, for the speaker and the listeners; null for whoever has to guess it. */
  card: z.object({ word: z.string(), forbidden: z.array(z.string()) }).nullable(),
  myPoints: z.number().nullable(),
});
export type TonguePlayerView = z.infer<typeof tonguePlayerViewSchema>;
