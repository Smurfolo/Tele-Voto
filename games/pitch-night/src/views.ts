// View builders. Who invented what stays out of every view until the result, except the inventor's.
import type { PlayerId } from "@opg/protocol";
import { canInvest } from "./rules";
import { thumbnailOf } from "./thumbnail";
import type { DrawTask, Invention, InventionView, Offer, PitchHostView, PitchPlayerView, PitchState } from "./state";

export function isPhaseDone(state: PitchState, playerId: PlayerId): boolean {
  if (state.phase === "problem") return state.problems[playerId] !== undefined;
  if (state.phase === "draw") return state.inventions.every((invention) => invention.inventorId !== playerId || invention.done);
  return state.phase === "invest" && (state.investments[playerId] !== undefined || !canInvest(state, playerId));
}

function baseOf(state: PitchState) {
  return {
    phase: state.phase,
    playerIds: [...state.playerIds],
    doneIds: state.playerIds.filter((id) => isPhaseDone(state, id)),
    pitchNumber: state.phase === "pitch" ? state.pitchIndex + 1 : 0,
    pitchCount: state.phase === "problem" || state.phase === "draw" ? 0 : state.inventions.length,
    presenterId: state.phase === "pitch" ? (state.inventions[state.pitchIndex]?.presenterId ?? null) : null,
    totals: { ...state.scores },
  };
}

function inventionView(state: PitchState, invention: Invention, slot: number): InventionView {
  const { problem, name, doodle, presenterId, inventorId } = invention;
  const isOut = state.phase === "result";
  return { slot, problem, name, doodle, presenterId, inventorId: isOut ? inventorId : null, funding: isOut ? (state.funding?.[slot] ?? null) : null };
}

/** The best funded first; equal ones in the order they were pitched. */
function byFunding(views: readonly InventionView[]): InventionView[] {
  const levels = [...new Set(views.map(({ funding }) => funding?.tokens ?? 0))];
  const ranked = levels.map((level) => ({ level, rank: levels.filter((other) => other > level).length }));
  return ranked.flatMap((_, rank) => {
    const level = ranked.find((each) => each.rank === rank)?.level;
    return views.filter(({ funding }) => (funding?.tokens ?? 0) === level);
  });
}

function stageOf(state: PitchState): InventionView[] {
  if (state.phase === "problem" || state.phase === "draw") return [];
  const views = state.inventions.map((invention, slot) => inventionView(state, invention, slot));
  if (state.phase === "pitch") return views.slice(state.pitchIndex, state.pitchIndex + 1);
  return state.phase === "result" ? byFunding(views) : views;
}

export function buildHostView(state: PitchState): PitchHostView {
  return { ...baseOf(state), inventions: stageOf(state) };
}

function taskOf(state: PitchState, playerId: PlayerId): DrawTask | null {
  const mine = state.phase === "draw" ? state.inventions.find((each) => each.inventorId === playerId) : undefined;
  if (mine === undefined) return null;
  return { problem: mine.problem, problemBy: mine.problemBy, name: mine.name, strokeCount: mine.doodle.s.length, done: mine.done };
}

function onStageFor(state: PitchState, playerId: PlayerId): PitchPlayerView["onStage"] {
  const current = state.phase === "pitch" ? state.inventions[state.pitchIndex] : undefined;
  return current === undefined ? null : { problem: current.problem, name: current.name, isMine: current.inventorId === playerId };
}

function offersFor(state: PitchState, playerId: PlayerId): Offer[] {
  if (state.phase !== "invest" && state.phase !== "result") return [];
  const isChoosing = state.phase === "invest" && !isPhaseDone(state, playerId);
  return state.inventions.map(({ problem, name, inventorId, doodle }, slot) => ({
    slot,
    problem,
    name,
    isMine: inventorId === playerId,
    thumbnail: isChoosing ? thumbnailOf(doodle) : null,
    tokens: state.phase === "result" ? (state.funding?.[slot]?.tokens ?? 0) : null,
  }));
}

/** What this player was offered to write about, and what they wrote. */
function writingFor(state: PitchState, playerId: PlayerId): Pick<PitchPlayerView, "suggestions" | "myProblem"> {
  if (state.phase !== "problem") return { suggestions: [], myProblem: null };
  return { suggestions: state.suggestions[playerId] ?? [], myProblem: state.problems[playerId] ?? null };
}

export function buildPlayerView(state: PitchState, playerId: PlayerId): PitchPlayerView {
  const base = baseOf(state);
  return {
    ...base,
    isPresenter: base.presenterId === playerId,
    ...writingFor(state, playerId),
    task: taskOf(state, playerId),
    onStage: onStageFor(state, playerId),
    offers: offersFor(state, playerId),
    myInvestment: state.investments[playerId] ?? null,
    myPoints: state.phase === "result" ? (state.points[playerId] ?? 0) : null,
  };
}
