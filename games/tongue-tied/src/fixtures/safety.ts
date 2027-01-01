// Tongue Tied's entry in the shared safety suite (@opg/sdk/safety).
import type { ForbiddenCard, ForbiddenCardContent } from "@opg/sdk";
import type { GameSafety } from "@opg/sdk/safety";
import { tongueTied } from "../index";
import { tongueHostViewSchema, tonguePhaseSchema, tonguePlayerViewSchema, type TongueAction, type TongueHostView, type TonguePlayerView, type TongueState } from "../state";
import { otherTeam, teamOnTurn } from "../teams";

const CHANGED: ForbiddenCard = { id: "changed", word: "changed", forbidden: ["v", "w", "x", "y", "z"] };

function withDeck(state: TongueState, isChanged: (at: number) => boolean): TongueState {
  return { ...state, deck: state.deck.map((card, at) => (isChanged(at) ? CHANGED : card)) };
}

export const tongueTiedSafety: GameSafety<TongueState, TongueAction, TongueHostView, TonguePlayerView, ForbiddenCardContent> = {
  game: tongueTied,
  phases: tonguePhaseSchema.options,
  screens: { host: tongueHostViewSchema, player: tonguePlayerViewSchema },
  actions: { start: "open", guessed: "open", pass: "open", slip: "open" },
  dealt: {
    "the card on the table": {
      change: (state) => (state.phase === "talk" ? withDeck(state, (at) => at === state.drawn % state.deck.length) : null),
      knownBy: (state) => [state.speakerId, ...state.teams[otherTeam(teamOnTurn(state.turnIndex))]],
    },
    "a card still to come": {
      change: (state) => withDeck(state, (at) => at > state.drawn || (at === state.drawn && state.phase !== "talk")),
    },
  },
  points: (view) => view.myPoints,
  // The team goes on guessing what it heard, and the other team still listens: nobody holds the room up.
  waitsInFull: ["talk"],
};
