// Stolen Words' entry in the shared safety suite (@opg/sdk/safety).
import type { Duel, ScrapContent } from "@opg/sdk";
import type { GameSafety } from "@opg/sdk/safety";
import { stolenWords } from "../index";
import { stolenHostViewSchema, stolenPhaseSchema, stolenPlayerViewSchema, type StolenAction, type StolenHostView, type StolenPlayerView, type StolenState } from "../state";

function isAtTheDesk(state: StolenState): boolean {
  return state.phase === "collect" || state.phase === "compose";
}

function swapAuthors(duel: Duel): Duel {
  return { ...duel, authorIds: [duel.authorIds[1], duel.authorIds[0]] };
}

/** The last duel of the round, while it is still to be staged. */
function hiddenDuel(state: StolenState): Duel | undefined {
  const last = state.duels.length - 1;
  return isAtTheDesk(state) || state.duelIndex < last ? state.duels[last] : undefined;
}

function withAuthorsOf(duel: Duel, other: Duel): Duel {
  return { ...duel, authorIds: other.authorIds, answers: other.answers };
}

/** The first and the last pair of authors trade prompts, answers and all, so nobody has more left to do. */
function tradePlaces(state: StolenState): StolenState | null {
  const first = state.duels[0];
  const last = state.duels.at(-1);
  if (first === undefined || last === undefined || first === last) return null;
  return { ...state, duels: [withAuthorsOf(first, last), ...state.duels.slice(1, -1), withAuthorsOf(last, first)] };
}

export const stolenWordsSafety: GameSafety<StolenState, StolenAction, StolenHostView, StolenPlayerView, ScrapContent> = {
  game: stolenWords,
  phases: stolenPhaseSchema.options,
  screens: { host: stolenHostViewSchema, player: stolenPlayerViewSchema },
  actions: {
    // The words of a reply are what the others build with, so they are out from then on.
    reply: { shownIn: ["compose", "vote", "reveal"] },
    compose: { shownIn: ["vote", "reveal"] },
    vote: { shownIn: ["reveal"] },
  },
  dealt: {
    "a prompt somebody else is answering": {
      change: (state) => {
        const hidden = hiddenDuel(state);
        if (hidden === undefined) return null;
        return { ...state, duels: state.duels.map((duel) => (duel === hidden ? { ...duel, prompt: "changed" } : duel)) };
      },
      // While the room collects words, not even its authors know what they are for.
      knownBy: (state) => (state.phase === "collect" ? [] : (hiddenDuel(state)?.authorIds ?? [])),
    },
    "a scrap still to come": {
      change: (state) => ({ ...state, scraps: state.scraps.map(() => ({ id: "changed", prompt: "changed", openers: ["changed"], glue: ["changed"] })) }),
    },
    "a question in another player's hands": {
      change: (state) => ({ ...state, openers: state.openers.map((opener) => (opener.playerId === state.playerIds[0] ? { ...opener, question: "changed" } : opener)) }),
      knownBy: (state) => state.playerIds.slice(0, 1),
    },
    "another player's board, and whose words are on it": {
      change: (state) => ({
        ...state,
        boards: state.boards.map((board, index) => (index === state.boards.length - 1 ? [[{ text: "changed", by: null }], [{ text: "changed", by: null }]] : board)),
      }),
      knownBy: (state) => state.duels.at(-1)?.authorIds ?? [],
    },
    "who is writing what, against whom": {
      change: (state) => (isAtTheDesk(state) ? tradePlaces(state) : null),
      knownBy: (state) => [state.duels[0], state.duels.at(-1)].flatMap((duel) => duel?.authorIds ?? []),
    },
    "who wrote the answers on stage": {
      change: (state) => {
        if (state.phase !== "vote") return null;
        return { ...state, duels: state.duels.map((duel, index) => (index === state.duelIndex ? swapAuthors(duel) : duel)) };
      },
      knownBy: (state) => state.duels[state.duelIndex]?.authorIds ?? [],
    },
  },
  points: (view) => view.myPoints,
};
