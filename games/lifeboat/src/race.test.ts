// The race to the lifeboat: steps, bites, who gets in, and the awards.
import { describe, expect, it } from "vitest";
import { answered, ctx, EIGHT, IDS, NOW, racing } from "./fixtures/table";
import { awards, BITE_POINTS, BOAT_MS, DECK_POINTS, onDeadline, RACE_GOAL, RACE_QUESTIONS, SAVED_POINTS, setup, type LifeboatState } from "./index";

/** Plays the race on with these players right every time, up to the boat or the end of the questions. */
function runOn(state: LifeboatState, right: readonly string[]): LifeboatState {
  let next = state;
  for (let turn = 0; turn < RACE_QUESTIONS && next.phase === "question"; turn += 1) next = onDeadline(answered(next, right), ctx());
  return next;
}

/** Everybody at these steps, and these players hunting. */
function level(steps: Record<string, number>, sharks: string[]): LifeboatState {
  return { ...racing({ sharks }), steps };
}

describe("the start", () => {
  it("puts the deck ahead, the water behind and the sharks last", () => {
    const state = racing({ overboard: ["bo"], sharks: ["cy"], challenge: null });
    // Somebody in the water means a challenge first.
    expect(state.phase).toBe("challenge");
    const race = onDeadline(onDeadline(state, ctx()), ctx());
    expect(race).toMatchObject({ phase: "question", questionIndex: race.seaCount, steps: { ada: 2, bo: 1, cy: 0, di: 2 } });
  });
});

describe("running", () => {
  it("takes one step for a right answer, pays everyone alike and drops nobody", () => {
    const reveal = answered(racing({ sharks: ["cy"] }), ["ada", "cy"]);
    expect(reveal).toMatchObject({ phase: "reveal", steps: { ada: 3, bo: 2, cy: 1, di: 2 }, gained: { ada: DECK_POINTS, cy: DECK_POINTS }, fallen: [], overboard: [] });
    expect(onDeadline(reveal, ctx()).phase).toBe("question");
  });

  it("ends as soon as somebody reaches the boat, with everyone who got there saved", () => {
    const boat = runOn(racing(), ["ada", "bo"]);
    expect(boat).toMatchObject({
      phase: "boat", deadline: NOW + BOAT_MS, saved: ["ada", "bo"], steps: { ada: RACE_GOAL, bo: RACE_GOAL }, gained: { ada: SAVED_POINTS, bo: SAVED_POINTS },
      scores: { ada: 3 * DECK_POINTS + SAVED_POINTS, bo: 3 * DECK_POINTS + SAVED_POINTS, cy: 0, di: 0 },
    });
    expect(boat.questionIndex).toBe(boat.seaCount + 2);
    expect(onDeadline(boat, ctx())).toMatchObject({ finished: true, deadline: null });
  });

  it("saves whoever is closest when the questions run out", () => {
    const nobody = runOn(racing({ sharks: ["cy"] }), []);
    expect(nobody).toMatchObject({ phase: "boat", saved: ["ada", "bo", "di"] });
    const oneStep = runOn(answered(racing(), ["di"]), []);
    expect(runOn(onDeadline(oneStep, ctx()), [])).toMatchObject({ phase: "boat", saved: ["di"] });
  });

  it("plays to the last question when nobody gets there", () => {
    const boat = runOn(racing(), []);
    expect(boat.questionIndex).toBe(boat.questions.length - 1);
  });
});

describe("bites", () => {
  it("swaps a shark that is right with a runner it has caught up with", () => {
    const reveal = answered(level({ ada: 3, bo: 2, cy: 2, di: 2 }, ["cy"]), ["ada", "cy"]);
    expect(reveal.bites).toHaveLength(1);
    const prey = reveal.bites[0]?.prey ?? "";
    expect(["bo", "di"]).toContain(prey);
    expect(reveal).toMatchObject({ sharks: [prey], gained: { cy: DECK_POINTS + BITE_POINTS }, scores: { cy: DECK_POINTS + BITE_POINTS } });
    expect(reveal.steps).toMatchObject({ ada: 4, cy: 3, [prey]: 0 });
  });

  it("goes for the runner closest to the boat among those in reach", () => {
    const reveal = answered(level({ ada: 1, bo: 2, cy: 2, di: 4 }, ["cy"]), ["cy"]);
    expect(reveal.bites).toEqual([{ shark: "cy", prey: "bo" }]);
  });

  it("needs the right answer, and somebody within reach", () => {
    expect(answered(level({ ada: 1, bo: 1, cy: 3, di: 1 }, ["cy"]), ["ada"]).bites).toEqual([]);
    expect(answered(level({ ada: 3, bo: 3, cy: 1, di: 3 }, ["cy"]), ["cy"]).bites).toEqual([]);
  });

  it("never bites a player already in the boat", () => {
    const reveal = answered(level({ ada: 4, bo: 0, cy: 4, di: 0 }, ["cy", "bo", "di"]), ["ada", "cy"]);
    expect(reveal).toMatchObject({ bites: [], steps: { ada: RACE_GOAL } });
    expect(onDeadline(reveal, ctx())).toMatchObject({ phase: "boat", saved: ["ada"] });
  });

  it("gives each shark a runner of its own, and nobody two bites in one go", () => {
    const at = ctx({ ids: EIGHT });
    const sharks = ["ada", "bo", "cy"];
    const state: LifeboatState = { ...racing({ sharks }, at), steps: Object.fromEntries(EIGHT.map((id) => [id, 2])) };
    const { bites, sharks: after, steps } = answered(state, sharks, at);
    expect(bites).toHaveLength(3);
    expect(new Set(bites.flatMap(({ shark, prey }) => [shark, prey])).size).toBe(6);
    expect(new Set(after)).toEqual(new Set(bites.map(({ prey }) => prey)));
    for (const { shark, prey } of bites) expect([steps[shark], steps[prey]]).toEqual([3, 0]);
  });

  it("lets a bitten runner bite back later on", () => {
    const first = answered(level({ ada: 1, bo: 0, cy: 1, di: 0 }, ["cy"]), ["cy"]);
    expect(first.bites).toEqual([{ shark: "cy", prey: "ada" }]);
    const second = answered({ ...onDeadline(first, ctx()), steps: { ada: 1, bo: 0, cy: 2, di: 0 } }, ["ada"]);
    expect(second.bites).toEqual([{ shark: "ada", prey: "cy" }]);
    expect(second.sharks).toEqual(["cy"]);
  });

  it("gives the boat to the sharks when nobody is left to hunt", () => {
    const boat = runOn({ ...racing({ sharks: IDS }), steps: { ada: 0, bo: 0, cy: 0, di: 0 } }, ["bo"]);
    expect(boat).toMatchObject({ phase: "boat", saved: ["bo"], bites: [] });
  });
});

it("hands out awards for what players did the most of", () => {
  const start = setup(ctx());
  expect(awards(start)).toEqual([]);
  const tallies = {
    ada: { right: 5, dips: 0, rescues: 0, sabotages: 0, bites: 0 },
    bo: { right: 1, dips: 3, rescues: 2, sabotages: 0, bites: 0 },
    cy: { right: 1, dips: 1, rescues: 0, sabotages: 2, bites: 1 },
    di: { right: 0, dips: 0, rescues: 0, sabotages: 0, bites: 0 },
  };
  const given = awards({ ...start, tallies });
  expect(given.map(({ id }) => id)).toEqual(["jaws", "rope-cutter", "know-it-all", "cat-lives", "sea-dog"]);
});
