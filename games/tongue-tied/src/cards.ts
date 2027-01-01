// The cards of a turn: which one is on the table, and what the ones already played are worth.
import type { ForbiddenCard } from "@opg/sdk";
import { CARD_POINTS, PASSES_PER_TURN, type Outcome, type PlayedCard, type TeamIndex, type TongueState } from "./state";

/** The card being described, or null when nobody is speaking. A spent deck starts over. */
export function cardOnTable({ phase, deck, drawn }: Pick<TongueState, "phase" | "deck" | "drawn">): ForbiddenCard | null {
  return phase === "talk" ? (deck[drawn % deck.length] ?? null) : null;
}

export function countOf(played: readonly PlayedCard[], outcome: Outcome): number {
  return played.filter((card) => card.outcome === outcome).length;
}

export function passesLeft(played: readonly PlayedCard[]): number {
  return Math.max(0, PASSES_PER_TURN - countOf(played, "pass"));
}

/** A guessed word pays the team that guessed it; a forbidden one pays the team that caught it. */
export function gainedBy(played: readonly PlayedCard[], team: TeamIndex): [number, number] {
  const guessed = countOf(played, "guessed") * CARD_POINTS;
  const caught = countOf(played, "slip") * CARD_POINTS;
  return team === 0 ? [guessed, caught] : [caught, guessed];
}
