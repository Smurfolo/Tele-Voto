// View builders. A board shows its words but never whose they are, and no answer shows its author
// before the reveal.
import type { PlayerId } from "@opg/protocol";
import { duelMultiplier, duelView, hasAnsweredDuels, myDuel, sideOf } from "@opg/sdk";
import type { ComposeTask, OpenerTask, StolenHostView, StolenPlayerView, StolenState } from "./state";

export function hasReplied(state: StolenState, playerId: PlayerId): boolean {
  return state.openers.every((opener) => opener.playerId !== playerId || opener.reply !== null);
}

export function isPhaseDone(state: StolenState, playerId: PlayerId): boolean {
  if (state.phase === "collect") return hasReplied(state, playerId);
  return state.phase === "compose" && hasAnsweredDuels(state.duels, playerId);
}

export function buildHostView(state: StolenState): StolenHostView {
  return {
    phase: state.phase,
    roundNumber: state.roundIndex + 1,
    roundCount: state.roundCount,
    pointsMultiplier: duelMultiplier(state),
    playerIds: [...state.playerIds],
    doneIds: state.playerIds.filter((id) => isPhaseDone(state, id)),
    totals: { ...state.scores },
    duel: duelView(state),
  };
}

function openersOf(state: StolenState, playerId: PlayerId): OpenerTask[] {
  if (state.phase !== "collect") return [];
  return state.openers.flatMap(({ playerId: owner, question, reply }, opener) => (owner === playerId ? [{ opener, question, reply }] : []));
}

function tasksOf(state: StolenState, playerId: PlayerId): ComposeTask[] {
  if (state.phase !== "compose") return [];
  return state.duels.flatMap((duel, index) => {
    const side = sideOf(duel, playerId);
    if (side === null) return [];
    const words = (state.boards[index]?.[side] ?? []).map(({ text }) => text);
    return [{ duel: index, prompt: duel.prompt, words, answer: duel.answers[side] }];
  });
}

export function buildPlayerView(state: StolenState, playerId: PlayerId): StolenPlayerView {
  return {
    ...buildHostView(state),
    openers: openersOf(state, playerId),
    tasks: tasksOf(state, playerId),
    mine: myDuel(state, playerId),
    myPoints: state.phase === "reveal" ? (state.pointsThisRound[playerId] ?? 0) : null,
  };
}
