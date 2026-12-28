// Pitch Night's end-of-game awards.
import type { Award, PlayerId } from "@opg/protocol";
import { topAward } from "@opg/sdk";
import { TOKENS, type Invention, type PitchState } from "./state";

/** Tokens taken by the inventions each player still here had this hand in. */
function tokensBy(state: PitchState, hand: (invention: Invention) => PlayerId | null): Record<PlayerId, number> {
  return Object.fromEntries(
    state.playerIds.map((id) => [
      id,
      state.inventions.reduce((sum, invention, slot) => {
        if (hand(invention) !== id) return sum;
        const { tokens = 0, backers = {} } = state.funding?.[slot] ?? {};
        return sum + tokens - (backers[id] ?? 0);
      }, 0),
    ]),
  );
}

/** Players who put every token they had on one invention. */
function allIn(state: PitchState): Record<PlayerId, number> {
  return Object.fromEntries(
    state.playerIds.flatMap((id): Array<[PlayerId, number]> => (state.investments[id]?.includes(TOKENS) ? [[id, TOKENS]] : [])),
  );
}

export function pitchNightAwards(state: PitchState): Award[] {
  return [
    topAward("golden-idea", tokensBy(state, ({ inventorId }) => inventorId), 1),
    topAward("silver-tongue", tokensBy(state, ({ presenterId }) => presenterId), 1),
    topAward("all-in", allIn(state), 1),
  ].filter((award) => award !== null);
}
