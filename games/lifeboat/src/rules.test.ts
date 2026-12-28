// The sinking: questions, who falls in, the challenges and who turns into a shark.
import { describe, expect, it } from "vitest";
import { LEFT_PLAYER_GRACE_MS } from "@opg/sdk";
import { minutesMatchLength } from "@opg/sdk/testing";
import { answered, attempt, ctx, EIGHT, facts, gameOf, IDS, NOW, pick, racing, sabotage, swimming, trivia } from "./fixtures/table";
import {
  BOAT_MS, CHALLENGE_MS, DECK_POINTS, lifeboat, lifeboatActionSchema, onAction, onDeadline, onPlayerRemoved, onPlayersChanged, QUESTION_MS,
  QUICK_RACE_GOAL, QUICK_RACE_QUESTIONS, QUICK_SEA_QUESTIONS, RACE_GOAL, RACE_QUESTIONS, RESCUE_MS, RESCUE_POINTS, REVEAL_MS, SABOTAGE_POINTS,
  SEA_QUESTIONS, setup, STEADY_MS, WATER_POINTS, WAVES_EACH, type LifeboatState,
} from "./index";

/** Whether everybody still in the game has a score, and nobody else. */
const scored = (state: LifeboatState) => Object.keys(state.scores);

describe("setup", () => {
  it.each([
    { name: "standard", options: {}, sea: SEA_QUESTIONS, race: RACE_QUESTIONS, goal: RACE_GOAL },
    { name: "quick", options: { length: "quick" as const }, sea: QUICK_SEA_QUESTIONS, race: QUICK_RACE_QUESTIONS, goal: QUICK_RACE_GOAL },
  ])("deals a $name game its questions", ({ options, sea, race, goal }) => {
    const at = ctx({ options });
    const state = setup(at);
    expect({ sea: state.seaCount, all: state.questions.length, goal: state.goal }).toEqual({ sea, all: sea + race, goal });
    expect(lifeboat.itemsNeeded?.(IDS.length, at.options)).toBe(sea + race);
    expect(lifeboat.usedContentIds?.(state)).toEqual(state.questions.map(({ id }) => id));
  });

  it.each([["facts", facts()], ["trivia", trivia()]] as const)("asks four options with one right answer, from %s", (_kind, content) => {
    for (const { id, options, correct, source } of setup(ctx({ content })).questions) {
      const number = id.replace("item-", "");
      expect(new Set(options).size).toBe(4);
      expect(options[correct]).toBe(`right ${number}`);
      expect(options.filter((option) => option.startsWith("right"))).toHaveLength(1);
      expect(source).toBe(`source ${number}`);
    }
  });

  it("does not always put the right answer in the same place", () => {
    expect(new Set(setup(ctx()).questions.map(({ correct }) => correct)).size).toBeGreaterThan(1);
  });

  it("asks for the questions the VIP chose", () => {
    expect(lifeboat.contentKindFor?.(ctx({ options: { topic: "culture" } }).options)).toBe("trivia");
    expect(lifeboat.contentKindFor?.(ctx({ options: { topic: "odd" } }).options)).toBe("facts");
    expect(lifeboat.contentKindFor?.(ctx().options)).toBe("facts");
  });

  it("shortens the sinking, not the race, when the packs are thin", () => {
    expect(setup(ctx({ content: facts(7) })).seaCount).toBe(2);
    const straightToIt = setup(ctx({ content: facts(3) }));
    expect(straightToIt.seaCount).toBe(0);
    expect(straightToIt.steps).toEqual({ ada: 2, bo: 2, cy: 2, di: 2 });
  });
});

describe("a question", () => {
  it("waits for everyone, then pays the right ones and drops the rest in the water", () => {
    const state = setup(ctx());
    const waiting = pick(pick(pick(state, "ada", true), "bo", false), "cy", true);
    expect(waiting.phase).toBe("question");
    const reveal = pick(waiting, "di", false);
    expect(reveal).toMatchObject({
      phase: "reveal", deadline: NOW + REVEAL_MS, fallen: ["bo", "di"], overboard: ["bo", "di"], gained: { ada: DECK_POINTS, cy: DECK_POINTS },
      scores: { ada: DECK_POINTS, bo: 0, cy: DECK_POINTS, di: 0 },
    });
  });

  it("drops whoever never answered", () => {
    const reveal = onDeadline(pick(setup(ctx()), "ada", true), ctx());
    expect(reveal.overboard).toEqual(["bo", "cy", "di"]);
  });

  it("keeps the first answer, only to this question and only from its players", () => {
    const state = setup(ctx());
    const once = pick(state, "ada", true);
    expect(pick(once, "ada", false)).toBe(once);
    expect(pick(state, "stranger", true)).toBe(state);
    expect(onAction(state, "ada", { type: "pick", question: 1, option: 0 }, ctx())).toBe(state);
    expect(attempt(state, "ada", [3])).toBe(state);
    expect(sabotage(state, "ada", 0)).toBe(state);
  });

  it("pays a swimmer half, and keeps them in the water however right they are", () => {
    const wet = answered(swimmingOn(["bo"]), IDS);
    expect(wet.gained).toEqual({ ada: DECK_POINTS, bo: WATER_POINTS, cy: DECK_POINTS, di: DECK_POINTS });
    expect(wet).toMatchObject({ overboard: ["bo"], fallen: [] });
  });

  it("goes straight on when nobody is in the water", () => {
    const next = onDeadline(answered(setup(ctx()), IDS), ctx());
    expect({ phase: next.phase, question: next.questionIndex, deadline: next.deadline }).toEqual({ phase: "question", question: 1, deadline: NOW + QUESTION_MS });
  });

  it("gives more time at a relaxed pace", () => {
    expect(setup(ctx({ options: { pace: "relaxed" } })).deadline).toBe(NOW + QUESTION_MS * 1.5);
  });
});

/** The next question, with these players still in the water after a challenge nobody tried. */
function swimmingOn(wet: readonly string[]): LifeboatState {
  return onDeadline(onDeadline(swimming("breath", wet), ctx()), ctx());
}

describe("a challenge", () => {
  it("opens after a reveal with somebody in the water, one type after the other", () => {
    let state = gameOf(["ropes", "breath"]);
    // Somebody new falls in each time: whoever lost twice is a shark, and swims no more.
    const types = ["ada", "bo", "cy"].map((falls) => {
      state = onDeadline(answered(state, IDS.filter((id) => id !== falls)), ctx());
      expect({ phase: state.phase, deadline: state.deadline }).toEqual({ phase: "challenge", deadline: NOW + CHALLENGE_MS });
      const type = state.challenge?.type;
      state = onDeadline(onDeadline(state, ctx()), ctx());
      return type;
    });
    expect(types).toEqual(["ropes", "breath", "ropes"]);
  });

  it.each([
    ["shoal", (state: LifeboatState) => [state.challenge?.type === "shoal" ? state.challenge.fish.length : 0], [999]],
    ["signals", (state: LifeboatState) => (state.challenge?.type === "signals" ? state.challenge.sequence : []), [9, 9, 9, 9, 9, 9]],
    ["breath", (state: LifeboatState) => [state.challenge?.type === "breath" ? state.challenge.targetMs : 0], [60_000]],
    ["steady", () => [STEADY_MS], [0]],
  ] as const)("puts a swimmer who wins the %s back aboard, and keeps the other in", (type, perfect, hopeless) => {
    const state = swimming(type, ["ada", "bo"]);
    const first = attempt(state, "ada", [...perfect(state)]);
    expect(first.phase).toBe("challenge");
    const rescue = attempt(first, "bo", [...hopeless]);
    expect(rescue).toMatchObject({
      phase: "rescue", deadline: NOW + RESCUE_MS, rescued: ["ada"], overboard: ["bo"], misses: { bo: 1 }, turned: [], gained: { ada: RESCUE_POINTS },
    });
    expect(onDeadline(rescue, ctx())).toMatchObject({ phase: "question", questionIndex: 1, rescued: [], challenge: null });
  });

  it("takes one try, from a swimmer, that the challenge has room for", () => {
    const state = swimming("ropes", ["ada", "bo"]);
    const once = attempt(state, "ada", [0]);
    expect(attempt(once, "ada", [1])).toBe(once);
    expect(attempt(state, "cy", [0])).toBe(state);
    expect(attempt(state, "ada", [4])).toBe(state);
    expect(pick(state, "ada", true)).toBe(state);
  });

  it("does not wait for the dry players when they have nothing they must do", () => {
    expect(attempt(swimming("steady", ["ada"]), "ada", [STEADY_MS]).phase).toBe("rescue");
    expect(attempt(swimming("breath", ["ada"]), "ada", [1]).phase).toBe("rescue");
  });

  it("goes on when the whole room is in the water and nobody can sabotage", () => {
    const at = ctx({ ids: EIGHT });
    const rescue = EIGHT.reduce((state, id, index) => attempt(state, id, [index % 4], at), swimming("ropes", EIGHT, at));
    expect(rescue.phase).toBe("rescue");
    expect(rescue.rescued).toHaveLength(6);
    expect(rescue.saboteurs).toEqual([]);
  });

  it("gives up on a challenge that was never dealt", () => {
    const broken = { ...swimming("ropes", ["ada"]), challenge: null };
    expect(onDeadline(broken, ctx())).toMatchObject({ phase: "question", questionIndex: 1 });
  });
});

describe("sabotage", () => {
  it("cuts the rope the dry players chose, and pays them for a swimmer on it", () => {
    let state = swimming("ropes", ["ada", "bo"]);
    state = sabotage(sabotage(state, "cy", 2), "di", 2);
    expect(state.phase).toBe("challenge");
    const rescue = attempt(attempt(state, "ada", [2]), "bo", [0]);
    expect(rescue).toMatchObject({
      phase: "rescue", challenge: { traps: [2] }, rescued: ["bo"], overboard: ["ada"], saboteurs: ["cy", "di"],
      gained: { bo: RESCUE_POINTS, cy: SABOTAGE_POINTS, di: SABOTAGE_POINTS },
    });
  });

  it("puts sharks under two crates", () => {
    const at = ctx({ ids: EIGHT });
    let state = swimming("crates", ["ada", "bo", "cy", "di", "eli"], at);
    state = [["fay", 5], ["gus", 1], ["hana", 5]].reduce((next, [id, spot]) => sabotage(next, String(id), Number(spot), at), state);
    const tries = { ada: 5, bo: 1, cy: 0, di: 0, eli: 0 };
    const rescue = Object.entries(tries).reduce((next, [id, spot]) => attempt(next, id, [spot], at), state);
    expect(rescue.challenge).toMatchObject({ traps: [5, 1] });
    // Three on one crate sink it, though no shark is under it.
    expect(rescue).toMatchObject({ rescued: [], overboard: ["ada", "bo", "cy", "di", "eli"], saboteurs: ["fay", "gus", "hana"] });
  });

  it("is one choice, on a spot that is there, by somebody out of the water", () => {
    const state = swimming("ropes", ["ada"]);
    const once = sabotage(state, "cy", 0);
    expect(sabotage(once, "cy", 1)).toBe(once);
    expect(sabotage(state, "ada", 0)).toBe(state);
    expect(sabotage(state, "cy", 4)).toBe(state);
    expect(sabotage(swimming("crates", ["ada"]), "cy", 5).sabotage).toEqual({ cy: [5] });
    const calm = swimming("shoal", ["ada"]);
    expect(sabotage(calm, "cy", 0)).toBe(calm);
  });

  it("sends a few waves each, and they are felt at once", () => {
    const full = Array.from({ length: WAVES_EACH }).reduce<LifeboatState>((state) => sabotage(state, "cy", 0), swimming("steady", ["ada", "bo"]));
    expect(full.sabotage).toEqual({ cy: [WAVES_EACH] });
    expect(sabotage(full, "cy", 0)).toBe(full);
    const both = sabotage(full, "di", 0);
    expect(lifeboat.hostView(both, ctx()).waves).toBe(WAVES_EACH + 1);
    expect(lifeboat.playerView(both, "cy", ctx()).mySabotages).toBe(WAVES_EACH);
    const rescue = attempt(attempt(both, "ada", [9000]), "bo", [100]);
    expect(rescue).toMatchObject({ rescued: ["ada"], saboteurs: ["cy", "di"], gained: { ada: RESCUE_POINTS, cy: SABOTAGE_POINTS, di: SABOTAGE_POINTS } });
  });
});

describe("sharks", () => {
  /** Bo loses two challenges running. */
  function hunted(): LifeboatState {
    const again = onDeadline(answered(swimmingOn(["bo"]), ["ada", "cy", "di"]), ctx());
    return onDeadline(again, ctx());
  }

  it("is what a swimmer turns into after two challenges lost in a row", () => {
    const rescue = hunted();
    expect(rescue).toMatchObject({ phase: "rescue", sharks: ["bo"], turned: ["bo"], overboard: [], misses: { bo: 2 } });
  });

  it("starts counting again once a swimmer is back aboard", () => {
    const back = attempt(onDeadline(answered(swimmingOn(["bo"]), ["ada", "cy", "di"]), ctx()), "bo", [7000]);
    const perfect = back.challenge?.type === "breath" ? back.challenge.targetMs : 0;
    const rescued = attempt(onDeadline(answered(swimmingOn(["bo"]), ["ada", "cy", "di"]), ctx()), "bo", [perfect]);
    expect(rescued).toMatchObject({ rescued: ["bo"], sharks: [], misses: {} });
    const wetAgain = onDeadline(answered(onDeadline(rescued, ctx()), ["ada", "cy", "di"]), ctx());
    expect(onDeadline(wetAgain, ctx())).toMatchObject({ sharks: [], overboard: ["bo"], misses: { bo: 1 } });
  });

  it("answers for half, never falls in, and has no challenge of its own", () => {
    const question = onDeadline(hunted(), ctx());
    expect(answered(question, IDS).gained).toMatchObject({ bo: WATER_POINTS });
    const wrong = answered(question, ["ada", "cy", "di"]);
    expect(wrong).toMatchObject({ fallen: [], overboard: [], sharks: ["bo"] });
    expect(onDeadline(wrong, ctx()).phase).toBe("question");
  });

  it("sabotages the swimmers like everybody on deck", () => {
    const state: LifeboatState = { ...swimming("ropes", ["ada"]), sharks: ["bo"] };
    expect(sabotage(state, "bo", 3).sabotage).toEqual({ bo: [3] });
    expect(attempt(state, "bo", [3])).toBe(state);
  });
});

describe("players who leave", () => {
  it("does not wait the whole clock for one who is gone, and gives it back when they return", () => {
    const three = ["ada", "bo", "cy"].reduce((state, id) => pick(state, id, true), setup(ctx()));
    const away = onPlayersChanged(three, ctx({ connected: ["ada", "bo", "cy"] }));
    expect(away.deadline).toBe(NOW + LEFT_PLAYER_GRACE_MS);
    expect(onPlayersChanged(away, ctx()).deadline).toBe(NOW + QUESTION_MS);
  });

  it("waits a little for a swimmer who dropped, and for a dry one with a rope to cut", () => {
    const swimmer = attempt(swimming("breath", ["ada", "bo"]), "ada", [1]);
    expect(onPlayersChanged(swimmer, ctx({ connected: ["ada", "cy", "di"] })).deadline).toBe(NOW + LEFT_PLAYER_GRACE_MS);
    const cutter = sabotage(attempt(swimming("ropes", ["ada"]), "ada", [1]), "bo", 1);
    expect(onPlayersChanged(cutter, ctx({ connected: ["ada", "bo", "cy"] })).deadline).toBe(NOW + CHALLENGE_MS);
    expect(onPlayersChanged(sabotage(cutter, "cy", 0), ctx({ connected: ["ada", "bo", "cy"] })).deadline).toBe(NOW + LEFT_PLAYER_GRACE_MS);
  });

  it("leaves a phase that only shows something alone", () => {
    const reveal = answered(setup(ctx()), IDS);
    expect(onPlayersChanged(reveal, ctx({ connected: [] }))).toBe(reveal);
  });

  it("ends the question when the last one missing is kicked", () => {
    const three = ["ada", "bo", "cy"].reduce((state, id) => pick(state, id, true), setup(ctx()));
    const reveal = onPlayerRemoved(three, "di", ctx());
    expect(reveal.phase).toBe("reveal");
    expect(scored(reveal)).toEqual(["ada", "bo", "cy"]);
  });

  it.each(["breath", "ropes", "steady"] as const)("ends the %s when the only swimmer leaves", (type) => {
    const rescue = onPlayerRemoved(swimming(type, ["ada"]), "ada", ctx());
    expect(rescue).toMatchObject({ phase: "rescue", rescued: [], overboard: [], sharks: [] });
    expect(onDeadline(rescue, ctx())).toMatchObject({ phase: "question", questionIndex: 1 });
  });

  it("forgets everything about whoever is gone", () => {
    const over: Partial<LifeboatState> = { sharks: ["bo"], bites: [{ shark: "bo", prey: "ada" }, { shark: "cy", prey: "di" }] };
    const left = onPlayerRemoved(racing(over), "bo", ctx());
    expect(JSON.stringify({ ...left, questions: [] })).not.toContain('"bo"');
    const bitten = onPlayerRemoved({ ...racing(), bites: [{ shark: "bo", prey: "ada" }, { shark: "cy", prey: "di" }] }, "bo", ctx());
    expect(bitten.bites).toEqual([{ shark: "cy", prey: "di" }]);
  });

  it("ends the game when nobody is left, and changes nothing after that", () => {
    const empty = IDS.reduce((state, id) => onPlayerRemoved(state, id, ctx()), setup(ctx()));
    let over = empty;
    for (let turn = 0; turn < 3 && !over.finished; turn += 1) over = onDeadline(over, ctx());
    expect(over).toMatchObject({ finished: true, deadline: null });
    expect(onDeadline(over, ctx())).toBe(over);
    expect(pick(over, "ada", true)).toBe(over);
    expect(onPlayerRemoved(over, "ada", ctx())).toBe(over);
    expect(onPlayersChanged(over, ctx())).toBe(over);
    expect(lifeboat.isOver(over)).toBe(true);
  });

  it("takes no notice of a stranger", () => {
    const state = setup(ctx());
    expect(onPlayerRemoved(state, "stranger", ctx())).toBe(state);
  });
});

describe("what the screens are told", () => {
  it("says nothing of the answer until the reveal", () => {
    const state = pick(setup(ctx()), "ada", true);
    const hidden = { correct: null, source: null, picks: null };
    expect(lifeboat.hostView(state, ctx())).toMatchObject({ ...hidden, doneIds: ["ada"] });
    expect(lifeboat.playerView(state, "bo", ctx())).toMatchObject({ ...hidden, myPick: null, myPoints: null });
    const reveal = lifeboat.playerView(answered(state, IDS), "bo", ctx());
    expect(reveal.correct).toBe(state.questions[0]?.correct);
    expect(reveal.myPoints).toBe(DECK_POINTS);
  });

  it.each(["shoal", "signals"] as const)("keeps the %s on the TV and off the phones", (type) => {
    const state = swimming(type, ["ada", "bo"]);
    expect(lifeboat.hostView(state, ctx()).challenge).toEqual(state.challenge);
    for (const id of IDS) expect(lifeboat.playerView(state, id, ctx()).challenge).toEqual({ type, targetMs: null, sabotage: null });
  });

  it("tells nobody where a trap is being set until it springs", () => {
    const state = sabotage(swimming("ropes", ["ada", "bo"]), "cy", 3);
    const other = sabotage(swimming("ropes", ["ada", "bo"]), "cy", 1);
    expect(lifeboat.hostView(state, ctx())).toEqual(lifeboat.hostView(other, ctx()));
    expect(lifeboat.playerView(state, "ada", ctx())).toEqual(lifeboat.playerView(other, "ada", ctx()));
    expect(lifeboat.hostView(onDeadline(state, ctx()), ctx()).target).toEqual([3]);
  });

  it("lets the room react only while there is nothing to do", () => {
    const reveal = answered(setup(ctx()), ["ada"]);
    const phases = [setup(ctx()), reveal, onDeadline(reveal, ctx()), onDeadline(onDeadline(reveal, ctx()), ctx())];
    expect(phases.map((state) => [state.phase, lifeboat.canReact?.(state)])).toEqual([["question", false], ["reveal", true], ["challenge", false], ["rescue", true]]);
    expect(phases.map((state) => lifeboat.nextAfterMs?.(state) !== null)).toEqual([false, true, false, true]);
  });
});

it("refuses an action that is off any scale", () => {
  const bad = [
    { type: "pick", question: 0, option: 4 },
    { type: "attempt", question: 0, value: [] },
    { type: "attempt", question: 0, value: [60_001] },
    { type: "attempt", question: 0, value: [1, 2, 3, 4, 5, 6, 7] },
    { type: "sabotage", question: 0, spot: 6 },
  ];
  for (const action of bad) expect(lifeboatActionSchema.safeParse(action).success).toBe(false);
});

/** A typical room has somebody in the water after most questions, but not after every one. */
function typicalMs(sea: number, race: number): number {
  const isWet = 0.8;
  return sea * (QUESTION_MS + REVEAL_MS + isWet * (CHALLENGE_MS + RESCUE_MS)) + race * (QUESTION_MS + REVEAL_MS) + BOAT_MS;
}

it("advertises the length its phases add up to", () => {
  expect(minutesMatchLength(lifeboat.minutes, typicalMs(SEA_QUESTIONS, RACE_QUESTIONS))).toBe(true);
  expect(minutesMatchLength(lifeboat.quickMinutes?.(6) ?? 0, typicalMs(QUICK_SEA_QUESTIONS, QUICK_RACE_QUESTIONS))).toBe(true);
});
