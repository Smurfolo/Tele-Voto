// View builders. Nobody's view says who wrote an answer until its reveal.
import type { PlayerId } from "@opg/protocol";
import { duelMultiplier, duelView, hasAnsweredDuels, myDuel, sideOf } from "@opg/sdk";
import type { SnapHostView, SnapPlayerView, SnapState, SnapTask } from "./state";

export function buildHostView(state: SnapState): SnapHostView {
  return {
    phase: state.phase,
    roundNumber: state.roundIndex + 1,
    roundCount: state.roundCount,
    pointsMultiplier: duelMultiplier(state),
    playerIds: [...state.playerIds],
    doneIds: state.phase === "write" ? state.playerIds.filter((id) => hasAnsweredDuels(state.duels, id)) : [],
    totals: { ...state.scores },
    duel: duelView(state),
  };
}

function tasksOf(state: SnapState, playerId: PlayerId): SnapTask[] {
  if (state.phase !== "write") return [];
  return state.duels.flatMap((duel, index) => {
    const side = sideOf(duel, playerId);
    return side === null ? [] : [{ duel: index, prompt: duel.prompt, answer: duel.answers[side] }];
  });
}

export function buildPlayerView(state: SnapState, playerId: PlayerId): SnapPlayerView {
  return {
    ...buildHostView(state),
    tasks: tasksOf(state, playerId),
    mine: myDuel(state, playerId),
    myPoints: state.phase === "reveal" ? (state.pointsThisRound[playerId] ?? 0) : null,
  };
}
