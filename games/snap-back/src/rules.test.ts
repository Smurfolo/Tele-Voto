import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM_OPTIONS } from "@opg/protocol";
import { createRng, DUEL_REVEAL_MS, DUEL_VOTE_MS } from "@opg/sdk";
import { minutesMatchLength } from "@opg/sdk/testing";
import { onAction, onDeadline, onPlayerRemoved, onPlayersChanged, ROUNDS_PER_GAME, setup, snapBack, WRITE_MS, type SnapState } from "./index";

const IDS = ["ada", "bo", "cy", "di"];
const CONTENT = { kind: "quips" as const, items: Array.from({ length: 24 }, (_, i) => ({ id: `q${i}`, prompt: `prompt ${i}` })) };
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

function answered(state: SnapState, ids: readonly string[]): SnapState {
  return ids.reduce(
    (all, id) => state.duels.reduce((next, duel, at) => (duel.authorIds.includes(id) ? onAction(next, id, { type: "answer", round: 0, duel: at, text: `${id} says` }, ctx()) : next), all),
    state,
  );
}

describe("writing", () => {
  it("gives everyone two prompts and waits for all of them", () => {
    const state = setup(ctx());
    for (const id of IDS) expect(state.duels.filter((duel) => duel.authorIds.includes(id))).toHaveLength(2);
    expect(answered(state, IDS.slice(0, 3)).phase).toBe("write");
    expect(answered(state, IDS).phase).toBe("vote");
  });

  it("keeps the first answer, and only from the two it was dealt to", () => {
    const state = setup(ctx());
    const [author = ""] = state.duels[0]?.authorIds ?? [];
    const stranger = IDS.find((id) => !state.duels[0]?.authorIds.includes(id)) ?? "";
    const once = onAction(state, author, { type: "answer", round: 0, duel: 0, text: "first" }, ctx());
    expect(onAction(once, author, { type: "answer", round: 0, duel: 0, text: "second" }, ctx())).toEqual(once);
    expect(onAction(state, stranger, { type: "answer", round: 0, duel: 0, text: "mine" }, ctx())).toEqual(state);
    expect(onAction(state, author, { type: "answer", round: 1, duel: 0, text: "early" }, ctx())).toEqual(state);
  });

  it("stages only the duels somebody answered when time is up", () => {
    const state = onDeadline(answered(setup(ctx()), ["ada"]), ctx());
    expect(state.phase).toBe("vote");
    expect(state.duels[state.duelIndex]?.authorIds).toContain("ada");
  });

  it("goes on to the next round when nobody wrote a thing", () => {
    const next = onDeadline(setup(ctx()), ctx());
    expect({ phase: next.phase, round: next.roundIndex }).toEqual({ phase: "write", round: 1 });
    expect(onDeadline(next, ctx()).finished).toBe(true);
  });

  it("does not wait the whole clock for a player who is gone", () => {
    const state = onPlayersChanged(answered(setup(ctx()), ["ada", "bo", "cy"]), ctx(["ada", "bo", "cy"]));
    expect(state.deadline).toBeLessThan(now + WRITE_MS);
  });
});

describe("a game that is over", () => {
  it("changes for nothing any more", () => {
    const over = onDeadline(onDeadline(setup(ctx()), ctx()), ctx());
    expect(onDeadline(over, ctx())).toBe(over);
    expect(onAction(over, "ada", { type: "vote", round: 0, duel: 0, side: 0 }, ctx())).toBe(over);
    expect(onPlayerRemoved(over, "ada", ctx())).toBe(over);
    expect(onPlayersChanged(over, ctx())).toBe(over);
  });
});

it("ends when a kick leaves nobody to duel", () => {
  const alone = IDS.slice(1).reduce((state, id) => onPlayerRemoved(state, id, ctx()), setup(ctx()));
  expect(onPlayerRemoved(alone, "stranger", ctx())).toBe(alone);
  expect(onDeadline(alone, ctx()).finished).toBe(true);
});

/** A room of six that uses every clock in full. */
const PLAYERS = 6;
const TYPICAL_MS = ROUNDS_PER_GAME * (WRITE_MS + PLAYERS * (DUEL_VOTE_MS + DUEL_REVEAL_MS));

it("advertises the length its phases add up to", () => {
  expect(minutesMatchLength(snapBack.minutes, TYPICAL_MS)).toBe(true);
  expect(minutesMatchLength(snapBack.quickMinutes?.(PLAYERS) ?? 0, TYPICAL_MS / ROUNDS_PER_GAME)).toBe(true);
});
