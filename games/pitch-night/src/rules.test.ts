import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM_OPTIONS } from "@opg/protocol";
import { createRng, RELAXED_REVEAL_EXTRA_MS } from "@opg/sdk";
import { minutesMatchLength } from "@opg/sdk/testing";
import {
  DRAW_MS, INVEST_MS, onAction, onDeadline, onPlayerRemoved, onPlayersChanged, PITCH_MS, PITCH_POINTS_PER_TOKEN, pitchNight, POINTS_PER_TOKEN, PROBLEM_MS,
  QUICK_PITCH_MS, RESULT_MS, setup, TOP_BONUS, type PitchAction, type PitchState,
} from "./index";

const IDS = ["ada", "bo", "cy", "di"];
const CONTENT = { kind: "problems" as const, items: Array.from({ length: 24 }, (_, i) => ({ id: `p${i}`, prompt: `problem ${i}` })) };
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

const LINE = { c: 0, d: 10, g: 0, p: [0, 0, 10, 10] };

function act(state: PitchState, id: string, action: PitchAction): PitchState {
  return onAction(state, id, action, ctx());
}

function drawing(): PitchState {
  return IDS.reduce((state, id) => act(state, id, { type: "problem", text: `${id}'s problem` }), setup(ctx()));
}

function draw(state: PitchState, id: string): PitchState {
  return act(act(state, id, { type: "strokes", from: 0, strokes: [LINE] }), id, { type: "done", name: `${id}'s gadget` });
}

const pitching = () => IDS.reduce(draw, drawing());

function investing(): PitchState {
  let state = pitching();
  while (state.phase === "pitch") state = onDeadline(state, ctx());
  return state;
}

const slotOf = (state: PitchState, inventorId: string) => state.inventions.findIndex((each) => each.inventorId === inventorId);
const coins = (state: PitchState, on: string, count: number) => state.inventions.map((_, slot) => (slot === slotOf(state, on) ? count : 0));

describe("problems and drawings", () => {
  it("hands everyone somebody else's problem", () => {
    const { inventions, phase } = drawing();
    expect(phase).toBe("draw");
    expect(new Set(inventions.map((each) => each.inventorId))).toEqual(new Set(IDS));
    for (const each of inventions) expect(each).toMatchObject({ problem: `${each.problemBy}'s problem` });
    expect(inventions.every((each) => each.inventorId !== each.problemBy)).toBe(true);
  });

  it("uses the first suggestion of whoever wrote none", () => {
    const start = setup(ctx());
    const late = onDeadline(start, ctx());
    for (const each of late.inventions) expect(each.problem).toBe(start.suggestions[each.problemBy]?.[0]);
  });

  it("takes strokes, takes them back, and wants a drawing before it is done", () => {
    const start = drawing();
    expect(act(start, "ada", { type: "done", name: "Air" })).toBe(start);
    const drawn = act(start, "ada", { type: "strokes", from: 0, strokes: [LINE, LINE] });
    const undone = act(drawn, "ada", { type: "truncate", from: 2, to: 1 });
    expect(undone.inventions[slotOf(undone, "ada")]?.doodle.s).toHaveLength(1);
    expect(act(undone, "ada", { type: "truncate", from: 5, to: 4 })).toBe(undone);
    const named = act(undone, "ada", { type: "name", name: "Radar" });
    expect(act(named, "ada", { type: "name", name: "Radar" })).toBe(named);
    const done = act(named, "ada", { type: "done", name: "Radar" });
    expect(act(done, "ada", { type: "strokes", from: 1, strokes: [LINE] })).toBe(done);
  });

  it("ends without a show when nobody drew a thing", () => {
    expect(onDeadline(drawing(), ctx()).finished).toBe(true);
  });
});

describe("pitches", () => {
  it("has everyone sell once, never their own invention", () => {
    const { inventions } = investing();
    expect(new Set(inventions.map((each) => each.presenterId))).toEqual(new Set(IDS));
    expect(inventions.every((each) => each.presenterId !== each.inventorId)).toBe(true);
  });

  it("moves on only when the presenter says so", () => {
    const state = pitching();
    const presenterId = state.inventions[0]?.presenterId ?? "";
    const other = IDS.find((id) => id !== presenterId) ?? "";
    expect(act(state, other, { type: "pitch-done", pitch: 0 })).toBe(state);
    expect(act(state, presenterId, { type: "pitch-done", pitch: 3 })).toBe(state);
    expect(act(state, presenterId, { type: "pitch-done", pitch: 0 }).pitchIndex).toBe(1);
  });

  it("finds another presenter when theirs is kicked, and shortens the clock of one who is away", () => {
    const state = pitching();
    const presenterId = state.inventions[0]?.presenterId ?? "";
    const replaced = onPlayerRemoved(state, presenterId, ctx(IDS.filter((id) => id !== presenterId)));
    expect(replaced.inventions[0]?.presenterId).not.toBe(presenterId);
    const away = onPlayersChanged(state, ctx(IDS.filter((id) => id !== presenterId)));
    expect(away.deadline).toBeLessThan(state.deadline ?? 0);
    expect(onPlayersChanged(away, ctx()).deadline).toBe(state.deadline);
  });
});

describe("investing", () => {
  it("refuses coins on one's own invention, too many, none, and a second go", () => {
    const state = investing();
    const refused = [coins(state, "ada", 1), coins(state, "bo", 6), coins(state, "bo", 0), [1]];
    for (const tokens of refused) expect(act(state, "ada", { type: "invest", tokens })).toBe(state);
    const once = act(state, "ada", { type: "invest", tokens: coins(state, "bo", 5) });
    expect(act(once, "ada", { type: "invest", tokens: coins(state, "cy", 5) })).toBe(once);
  });

  it("pays the inventor, the top bonus, and the presenter for everybody else's coins", () => {
    const start = investing();
    const seller = start.inventions[slotOf(start, "bo")]?.presenterId ?? "";
    const backers = IDS.filter((id) => id !== "bo");
    const invested = backers.reduce((state, id) => act(state, id, { type: "invest", tokens: coins(state, "bo", 5) }), start);
    const end = act(invested, "bo", { type: "invest", tokens: coins(start, "ada", 2) });
    expect(end.phase).toBe("result");
    expect(end.points["bo"]).toBeGreaterThanOrEqual(15 * POINTS_PER_TOKEN + TOP_BONUS);
    expect(end.points[seller]).toBeGreaterThanOrEqual(10 * PITCH_POINTS_PER_TOKEN);
    expect(end.points[seller]).toBeLessThan(15 * PITCH_POINTS_PER_TOKEN + 2 * POINTS_PER_TOKEN);
    expect(pitchNight.awards?.(end)).toEqual([
      { id: "golden-idea", playerIds: ["bo"], value: 15 },
      { id: "silver-tongue", playerIds: [seller], value: 10 },
      { id: "all-in", playerIds: backers, value: 5 },
    ]);
  });

  it("leaves the results up longer at a relaxed pace", () => {
    const relaxed = { ...ctx(), options: { ...DEFAULT_ROOM_OPTIONS, pace: "relaxed" as const } };
    expect(onDeadline(investing(), ctx()).deadline).toBe(now + RESULT_MS);
    expect(onDeadline(investing(), relaxed).deadline).toBe(now + RESULT_MS + RELAXED_REVEAL_EXTRA_MS);
  });

  it("pays nobody when nobody invests, then ends", () => {
    const result = onDeadline(investing(), ctx());
    expect(Object.values(result.points)).toEqual([0, 0, 0, 0]);
    expect(pitchNight.awards?.(result)).toEqual([]);
    const over = onDeadline(result, ctx());
    expect(over.finished).toBe(true);
    expect(onDeadline(over, ctx())).toBe(over);
    expect(onPlayersChanged(over, ctx())).toBe(over);
    expect(act(over, "ada", { type: "problem", text: "late" })).toBe(over);
  });
});

it("drops a kicked player, and ends once fewer than two are left", () => {
  const without = onPlayerRemoved(drawing(), "ada", ctx());
  expect(slotOf(without, "ada")).toBe(-1);
  const alone = ["bo", "cy"].reduce((state, id) => onPlayerRemoved(state, id, ctx()), without);
  expect(alone.finished).toBe(true);
  expect(onPlayerRemoved(alone, "di", ctx())).toBe(alone);
  const result = onDeadline(investing(), ctx());
  expect(Object.keys(onPlayerRemoved(result, "ada", ctx()).scores)).toEqual(["bo", "cy", "di"]);
});

/** A room of six that uses every clock in full. */
const PLAYERS = 6;
const lengthWith = (pitchMs: number) => PROBLEM_MS + DRAW_MS + PLAYERS * pitchMs + INVEST_MS + RESULT_MS;

it("advertises the length its phases add up to", () => {
  expect(minutesMatchLength(pitchNight.minutes, lengthWith(PITCH_MS))).toBe(true);
  expect(minutesMatchLength(pitchNight.quickMinutes?.(PLAYERS) ?? 0, lengthWith(QUICK_PITCH_MS))).toBe(true);
});
