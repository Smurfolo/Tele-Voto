// Snap Back's entry in the shared safety suite (@opg/sdk/safety).
import type { Duel, QuipContent } from "@opg/sdk";
import type { GameSafety } from "@opg/sdk/safety";
import { snapBack } from "../index";
import { snapHostViewSchema, snapPhaseSchema, snapPlayerViewSchema, type SnapAction, type SnapHostView, type SnapPlayerView, type SnapState } from "../state";

function swapAuthors(duel: Duel): Duel {
  return { ...duel, authorIds: [duel.authorIds[1], duel.authorIds[0]] };
}

/** The last duel of the round, while it is still to be staged. */
function hiddenDuel(state: SnapState): Duel | undefined {
  const last = state.duels.length - 1;
  return state.phase === "write" || state.duelIndex < last ? state.duels[last] : undefined;
}

function withAuthorsOf(duel: Duel, other: Duel): Duel {
  return { ...duel, authorIds: other.authorIds, answers: other.answers };
}

/** The first and the last pair of authors trade prompts, answers and all, so nobody has more left to do. */
function tradePlaces(state: SnapState): SnapState | null {
  const first = state.duels[0];
  const last = state.duels.at(-1);
  if (first === undefined || last === undefined || first === last) return null;
  return { ...state, duels: [withAuthorsOf(first, last), ...state.duels.slice(1, -1), withAuthorsOf(last, first)] };
}

export const snapBackSafety: GameSafety<SnapState, SnapAction, SnapHostView, SnapPlayerView, QuipContent> = {
  game: snapBack,
  phases: snapPhaseSchema.options,
  screens: { host: snapHostViewSchema, player: snapPlayerViewSchema },
  actions: { answer: { shownIn: ["vote", "reveal"] }, vote: { shownIn: ["reveal"] } },
  dealt: {
    "a prompt somebody else is writing for": {
      change: (state) => {
        const hidden = hiddenDuel(state);
        if (hidden === undefined) return null;
        return { ...state, duels: state.duels.map((duel) => (duel === hidden ? { ...duel, prompt: "changed" } : duel)) };
      },
      knownBy: (state) => hiddenDuel(state)?.authorIds ?? [],
    },
    "a prompt still to come": {
      change: (state) => ({ ...state, prompts: state.prompts.map(() => ({ id: "changed", prompt: "changed" })) }),
    },
    "who is writing what, against whom": {
      change: (state) => (state.phase === "write" ? tradePlaces(state) : null),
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
