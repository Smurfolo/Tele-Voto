import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM_OPTIONS } from "@opg/protocol";
import { createRng, DUEL_REVEAL_MS, DUEL_VOTE_MS, type Duel } from "@opg/sdk";
import { minutesMatchLength } from "@opg/sdk/testing";
import {
  COLLECT_MS, COMPOSE_MS, MAX_TILES, onAction, onDeadline, onPlayerRemoved, onPlayersChanged, ROUNDS_PER_GAME, setup, stolenWords, type StolenState,
} from "./index";
import { boardFor, pickedTiles, sentenceOf, withLenders, wordsOf } from "./tiles";

const IDS = ["ada", "bo", "cy", "di"];
const CONTENT = { kind: "scraps" as const, items: Array.from({ length: 24 }, (_, i) => ({ id: `s${i}`, prompt: `awkward ${i}`, openers: [`one ${i}`, `two ${i}`, `three ${i}`], glue: ["the", "of"] })) };
let now = 1000;

function ctx(connectedIds = IDS) {
  return {
    now,
    connectedIds,
    content: CONTENT,
    rng: createRng(5),
    options: DEFAULT_ROOM_OPTIONS,
    players: IDS.map((id) => ({ id, name: id, avatar: "cat" as const })),
  };
}

describe("tiles", () => {
  it("cuts a sentence into words without its punctuation, and leaves apostrophes alone", () => {
    expect(wordsOf("Ieri, l'ho visto… al «Bar»!")).toEqual(["ieri", "l'ho", "visto", "al", "Bar"]);
    expect(wordsOf("a precipitevolissimevolmente b")).toEqual(["a", "b"]);
  });

  it("deals nobody their own words, and each word once", () => {
    const openers = [
      { playerId: "ada", question: "?", reply: "cheese" },
      { playerId: "bo", question: "?", reply: "Tea tea biscuits" },
      { playerId: "cy", question: "why ever", reply: null },
    ];
    const board = boardFor("ada", openers, ["the", "tea"], createRng(1));
    expect(board).toHaveLength(5);
    expect(new Set(board.map(({ text }) => text.toLowerCase()))).toEqual(new Set(["biscuits", "ever", "tea", "the", "why"]));
    expect(board.find(({ text }) => text === "why")?.by).toBeNull();
    expect(board.find(({ text }) => text === "biscuits")?.by).toBe("bo");
  });

  it("refuses a pick no phone could make", () => {
    const board = Array.from({ length: 20 }, (_, i) => ({ text: `w${i}`, by: null }));
    expect(pickedTiles(board, [2, 0])?.map(({ text }) => text)).toEqual(["w2", "w0"]);
    for (const picks of [[], [1, 1], [25], Array.from({ length: MAX_TILES + 1 }, (_, i) => i)]) expect(pickedTiles(board, picks)).toBeNull();
    expect(pickedTiles(Array.from({ length: 10 }, () => ({ text: "abcdefghijklmnop", by: null })), [0, 1, 2, 3, 4, 5, 6])).toBeNull();
  });

  it("writes the sentence with a capital and counts who lent the words", () => {
    expect(sentenceOf(["my", "tea"])).toBe("My tea");
    const duel: Duel = { prompt: "p", authorIds: ["ada", "bo"], answers: [null, null] };
    const tiles = [{ text: "a", by: "cy" }, { text: "b", by: null }, { text: "c", by: "cy" }];
    expect(withLenders(duel, 0, tiles).lenders).toEqual([{ cy: 2 }, {}]);
    expect(withLenders(duel, 1, tiles).lenders).toEqual([{}, { cy: 2 }]);
    expect(withLenders(withLenders(duel, 1, tiles), 0, [{ text: "of course", by: "di" }]).wordsBy).toEqual([["di", "di"], ["cy", null, "cy"]]);
  });
});

function replied(state: StolenState, ids: readonly string[]): StolenState {
  return state.openers.reduce((next, { playerId }, opener) => (ids.includes(playerId) ? onAction(next, playerId, { type: "reply", round: 0, opener, text: `${playerId} likes cake ${opener}` }, ctx()) : next), state);
}

function composed(state: StolenState): StolenState {
  return state.duels.reduce((all, duel, at) => duel.authorIds.reduce((next, id) => onAction(next, id, { type: "compose", round: 0, duel: at, tiles: [0, 1] }, ctx()), all), state);
}

describe("a round", () => {
  it("collects, then composes, then votes, as soon as everyone is done", () => {
    const start = setup(ctx());
    expect(start.openers.filter(({ playerId }) => playerId === "ada")).toHaveLength(3);
    expect(replied(start, ["ada", "bo", "cy"]).phase).toBe("collect");
    const desk = replied(start, IDS);
    expect(desk.phase).toBe("compose");
    const stage = composed(desk);
    expect(stage.phase).toBe("vote");
    expect(stage.duels[0]?.answers[0]).toMatch(/^[^a-z\s]\S* \S+$/);
  });

  it("takes one reply per question, from the player who got it", () => {
    const start = setup(ctx());
    const once = onAction(start, "ada", { type: "reply", round: 0, opener: 0, text: "one" }, ctx());
    expect(onAction(once, "ada", { type: "reply", round: 0, opener: 0, text: "two" }, ctx())).toBe(once);
    expect(onAction(start, "bo", { type: "reply", round: 0, opener: 0, text: "mine now" }, ctx())).toBe(start);
    expect(onAction(start, "ada", { type: "reply", round: 1, opener: 0, text: "early" }, ctx())).toBe(start);
    expect(onAction(start, "ada", { type: "reply", round: 0, opener: 60, text: "nowhere" }, ctx())).toBe(start);
  });

  it("takes one answer per duel, only from its authors, only from their board", () => {
    const desk = replied(setup(ctx()), IDS);
    const [author = ""] = desk.duels[0]?.authorIds ?? [];
    const stranger = IDS.find((id) => !desk.duels[0]?.authorIds.includes(id)) ?? "";
    const compose = (state: StolenState, id: string, tiles: number[]) => onAction(state, id, { type: "compose", round: 0, duel: 0, tiles }, ctx());
    const once = compose(desk, author, [1]);
    expect(once).not.toBe(desk);
    expect(compose(once, author, [0])).toBe(once);
    expect(compose(desk, author, [63])).toBe(desk);
    expect(compose(desk, stranger, [0])).toBe(desk);
  });

  it("still deals words when nobody answered a question, and ends when nobody builds", () => {
    const desk = onDeadline(setup(ctx()), ctx());
    expect(desk.boards[0]?.[0].length).toBeGreaterThan(0);
    const next = onDeadline(desk, ctx());
    expect({ phase: next.phase, round: next.roundIndex }).toEqual({ phase: "collect", round: 1 });
    const over = onDeadline(onDeadline(next, ctx()), ctx());
    expect(over.finished).toBe(true);
    expect(onDeadline(over, ctx())).toBe(over);
    expect(onPlayersChanged(over, ctx())).toBe(over);
    expect(onPlayerRemoved(over, "ada", ctx())).toBe(over);
    expect(onAction(over, "ada", { type: "vote", round: 0, duel: 0, side: 0 }, ctx())).toBe(over);
  });

  it("does not wait the whole clock for a player who is gone", () => {
    const state = onPlayersChanged(replied(setup(ctx()), ["ada", "bo", "cy"]), ctx(["ada", "bo", "cy"]));
    expect(state.deadline).toBeLessThan(now + COLLECT_MS);
  });
});

/** A room of six that uses every clock in full. */
const PLAYERS = 6;
const TYPICAL_MS = ROUNDS_PER_GAME * (COLLECT_MS + COMPOSE_MS + PLAYERS * (DUEL_VOTE_MS + DUEL_REVEAL_MS));

it("advertises the length its phases add up to", () => {
  expect(minutesMatchLength(stolenWords.minutes, TYPICAL_MS)).toBe(true);
  expect(minutesMatchLength(stolenWords.quickMinutes?.(PLAYERS) ?? 0, TYPICAL_MS / ROUNDS_PER_GAME)).toBe(true);
});
