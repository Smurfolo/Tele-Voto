// Lifeboat's entry in the shared safety suite (@opg/sdk/safety).
import type { FactContent, TriviaContent } from "@opg/sdk";
import type { GameSafety } from "@opg/sdk/safety";
import { lifeboat } from "../index";
import {
  lifeboatHostViewSchema, lifeboatPhaseSchema, lifeboatPlayerViewSchema, type Challenge, type LifeboatAction, type LifeboatHostView,
  type LifeboatPlayerView, type LifeboatState,
} from "../state";

/** The same challenge with another answer; null for one whose target the phones are told. */
function otherChallenge(challenge: Challenge | null): Challenge | null {
  if (challenge?.type === "shoal") return { ...challenge, fish: challenge.fish.slice(1) };
  if (challenge?.type === "signals") return { ...challenge, sequence: challenge.sequence.map((signal) => (signal + 1) % 4) };
  return null;
}

export const lifeboatSafety: GameSafety<LifeboatState, LifeboatAction, LifeboatHostView, LifeboatPlayerView, FactContent | TriviaContent> = {
  game: lifeboat,
  phases: lifeboatPhaseSchema.options,
  screens: { host: lifeboatHostViewSchema, player: lifeboatPlayerViewSchema },
  actions: { pick: { shownIn: ["reveal", "challenge", "rescue", "boat"] }, attempt: { shownIn: ["rescue"] }, sabotage: { shownIn: ["rescue"] } },
  dealt: {
    "which option is right": {
      change: (state) => {
        if (state.phase !== "question") return null;
        return {
          ...state,
          questions: state.questions.map((question, index) =>
            index === state.questionIndex ? { ...question, correct: (question.correct + 1) % question.options.length } : question),
        };
      },
    },
    "a question still to come": {
      change: (state) => ({
        ...state,
        questions: state.questions.map((question, index) => (index > state.questionIndex ? { ...question, prompt: "changed" } : question)),
      }),
    },
    "where the traps are being set": {
      change: (state) => {
        if (state.phase !== "challenge" || state.challenge?.type === "steady" || Object.keys(state.sabotage).length === 0) return null;
        return { ...state, sabotage: Object.fromEntries(Object.entries(state.sabotage).map(([id, [spot = 0]]) => [id, [(spot + 1) % 4]])) };
      },
    },
    "what the swimmers have to match": {
      change: (state) => {
        const challenge = state.phase === "challenge" ? otherChallenge(state.challenge) : null;
        return challenge && { ...state, challenge };
      },
    },
  },
  points: (view) => view.myPoints,
};
