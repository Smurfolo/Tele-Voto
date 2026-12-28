// Lifeboat's entry in the shared safety suite (@opg/sdk/safety).
import type { FactContent, TriviaContent } from "@opg/sdk";
import { TV, type GameSafety } from "@opg/sdk/safety";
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
    "which option is right, and the source that gives it away": {
      change: (state) => {
        if (state.phase !== "question") return null;
        return {
          ...state,
          questions: state.questions.map((question, index) =>
            index === state.questionIndex ? { ...question, correct: (question.correct + 1) % question.options.length, source: "changed" } : question),
        };
      },
    },
    "a question still to come": {
      change: (state) => ({
        ...state,
        questions: state.questions.map((question, index) =>
          index > state.questionIndex ? { id: "changed", prompt: "changed", options: question.options.map(() => "changed"), correct: 0, source: "changed" } : question),
      }),
    },
    "which challenge comes next": {
      change: (state) => ({ ...state, challengeOrder: [...state.challengeOrder.slice(1), ...state.challengeOrder.slice(0, 1)] }),
    },
    "who is ahead for the awards": {
      change: (state) => ({
        ...state,
        tallies: Object.fromEntries(Object.entries(state.tallies).map(([id, { right, dips, rescues, sabotages, bites }]) =>
          [id, { right: right + 1, dips: dips + 1, rescues: rescues + 1, sabotages: sabotages + 1, bites: bites + 1 }])),
      }),
    },
    "what the swimmers have to match": {
      change: (state) => {
        const challenge = state.phase === "challenge" ? otherChallenge(state.challenge) : null;
        return challenge && { ...state, challenge };
      },
      // The swimmers read it off the TV, so it must never be on a phone, where it would be the answer.
      knownBy: () => [TV],
    },
  },
  points: (view) => view.myPoints,
};
