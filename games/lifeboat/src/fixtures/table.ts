// A made-up table for Lifeboat's rules tests: who plays, what is asked, and shorthand for a turn.
import type { GameContext, FactContent, TriviaContent } from "@opg/sdk";
import { createRng } from "@opg/sdk";
import { DEFAULT_ROOM_OPTIONS, type RoomOptions } from "@opg/protocol";
import { onAction, onDeadline, setup, type ChallengeType, type LifeboatState } from "../index";

export const NOW = 1000;
export const IDS = ["ada", "bo", "cy", "di"];
export const EIGHT = [...IDS, "eli", "fay", "gus", "hana"];

const item = (index: number) => ({
  id: `item-${index}`,
  prompt: `question ${index}`,
  answer: `right ${index}`,
  decoys: [1, 2, 3, 4].map((decoy) => `wrong ${index}.${decoy}`),
  source: { title: `source ${index}`, url: `https://example.org/${index}` },
});

export function facts(count = 20): FactContent {
  return { kind: "facts", items: Array.from({ length: count }, (_, index) => ({ ...item(index), alternates: [] })) };
}

export function trivia(count = 20): TriviaContent {
  return { kind: "trivia", items: Array.from({ length: count }, (_, index) => item(index)) };
}

export type Ctx = GameContext<FactContent | TriviaContent> & { options: RoomOptions };

interface TableOptions {
  ids?: readonly string[];
  connected?: readonly string[];
  options?: Partial<RoomOptions>;
  content?: FactContent | TriviaContent;
  now?: number;
}

export function ctx({ ids = IDS, connected = ids, options = {}, content = facts(), now = NOW }: TableOptions = {}): Ctx {
  return {
    now,
    connectedIds: [...connected],
    content,
    rng: createRng(5),
    options: { ...DEFAULT_ROOM_OPTIONS, ...options },
    players: ids.map((id) => ({ id, name: id, avatar: "cat" as const })),
  };
}

const correctOf = (state: LifeboatState) => state.questions[state.questionIndex]?.correct ?? 0;

export function pick(state: LifeboatState, id: string, isRight: boolean, at = ctx()): LifeboatState {
  const option = isRight ? correctOf(state) : (correctOf(state) + 1) % 4;
  return onAction(state, id, { type: "pick", question: state.questionIndex, option }, at);
}

/** Everybody answers, these players rightly: the question ends in its reveal. */
export function answered(state: LifeboatState, right: readonly string[], at = ctx()): LifeboatState {
  return state.playerIds.reduce((next, id) => pick(next, id, right.includes(id), at), state);
}

export function attempt(state: LifeboatState, id: string, value: number[], at = ctx()): LifeboatState {
  return onAction(state, id, { type: "attempt", question: state.questionIndex, value }, at);
}

export function sabotage(state: LifeboatState, id: string, spot: number, at = ctx()): LifeboatState {
  return onAction(state, id, { type: "sabotage", question: state.questionIndex, spot }, at);
}

/** A game whose every challenge is of this type, or whose types come in this order. */
export function gameOf(types: ChallengeType | ChallengeType[], at = ctx()): LifeboatState {
  return { ...setup(at), challengeOrder: [types].flat() };
}

/** The first question is over and these players are in the water, about to swim for it. */
export function swimming(type: ChallengeType, wet: readonly string[], at = ctx()): LifeboatState {
  const state = gameOf(type, at);
  return onDeadline(answered(state, state.playerIds.filter((id) => !wet.includes(id)), at), at);
}

/** The first question of the race, with nobody in the water unless said otherwise. */
export function racing(over: Partial<LifeboatState> = {}, at = ctx()): LifeboatState {
  const start = setup(at);
  const reveal: LifeboatState = { ...start, phase: "reveal", questionIndex: start.seaCount - 1, ...over };
  return onDeadline(reveal, at);
}
