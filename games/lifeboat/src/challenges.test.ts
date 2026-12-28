import { describe, expect, it } from "vitest";
import { createRng } from "@opg/sdk";
import { challengeOrder, makeChallenge, rescuedBy, saboteursOf, targetOf, withTraps } from "./challenges";
import { challengeTypeSchema, SEQUENCE_LENGTH, SIGNAL_COUNT, SPOT_COUNTS, STEADY_MS, type Challenge, type ChallengeType, type Fish } from "./state";

const DEALS = Array.from({ length: 60 }, (_, seed) => createRng(seed));
const SOLO = new Set<ChallengeType>(["shoal", "signals", "breath"]);

function shoalOf(count: number): Challenge {
  const fish: Fish[] = Array.from({ length: count }, (_, index) => ({ x: index, y: 0, size: 5, left: false }));
  return { type: "shoal", startedAt: 0, fish };
}

const SIGNALS: Challenge = { type: "signals", startedAt: 0, sequence: [0, 1, 1, 2, 3, 0] };
const BREATH: Challenge = { type: "breath", startedAt: 0, targetMs: 7000 };
const STEADY: Challenge = { type: "steady", startedAt: 0 };
const ROPES: Challenge = { type: "ropes", startedAt: 0, traps: [1] };
const CRATES: Challenge = { type: "crates", startedAt: 0, traps: [1, 4] };

describe("what a game is dealt", () => {
  it("has every challenge once, a sabotage and a solo one by turns", () => {
    for (const rng of DEALS) {
      const order = challengeOrder(rng);
      expect(order).toHaveLength(challengeTypeSchema.options.length);
      expect(new Set(order)).toEqual(new Set(challengeTypeSchema.options));
      expect(order.map((type) => SOLO.has(type))).toEqual([false, true, false, true, false, true]);
    }
  });

  it("never hides one fish behind another, nor puts one out of the water", () => {
    for (const rng of DEALS) {
      const shoal = makeChallenge("shoal", 0, rng);
      if (shoal.type !== "shoal") throw new Error("a shoal expected");
      expect(shoal.fish.length).toBeGreaterThanOrEqual(14);
      expect(new Set(shoal.fish.map(({ x, y }) => `${Math.floor(x / 10)}:${Math.floor(y / 20)}`)).size).toBe(shoal.fish.length);
      for (const { x, y, size } of shoal.fish) {
        expect(x + size).toBeLessThanOrEqual(100);
        expect(y).toBeLessThan(100);
      }
    }
  });

  it("asks for signals and breaths a player can manage", () => {
    for (const rng of DEALS) {
      const signals = targetOf(makeChallenge("signals", 0, rng));
      expect(signals).toHaveLength(SEQUENCE_LENGTH);
      expect(signals.every((signal) => signal >= 0 && signal < SIGNAL_COUNT)).toBe(true);
      const [breath = 0] = targetOf(makeChallenge("breath", 0, rng));
      expect(breath).toBeGreaterThanOrEqual(5000);
      expect(breath).toBeLessThanOrEqual(10_000);
    }
  });
});

describe("the measured challenges", () => {
  it.each([
    { challenge: shoalOf(20), best: [21], middling: [15], worst: [40] },
    { challenge: SIGNALS, best: [0, 1, 1, 2, 3, 0], middling: [0, 1, 1, 0, 0, 0], worst: [3, 3, 3, 3, 3, 3] },
    { challenge: BREATH, best: [6900], middling: [8000], worst: [1000] },
    { challenge: STEADY, best: [9000], middling: [6000], worst: [100] },
  ])("puts the better half of the swimmers back aboard: $challenge.type", ({ challenge, best, middling, worst }) => {
    const attempts = { ada: worst, bo: best, cy: middling, di: worst };
    expect(rescuedBy(challenge, ["ada", "bo", "cy", "di"], attempts)).toEqual(["bo", "cy"]);
    expect(rescuedBy(challenge, ["ada", "bo", "cy"], attempts)).toEqual(["bo", "cy"]);
    expect(rescuedBy(challenge, ["ada", "bo"], attempts)).toEqual(["bo"]);
  });

  it("counts being over as much as being under", () => {
    expect(rescuedBy(shoalOf(20), ["ada", "bo"], { ada: [18], bo: [22] })).toEqual(["ada", "bo"]);
  });

  it("saves everyone level with the last place up", () => {
    expect(rescuedBy(BREATH, ["ada", "bo", "cy", "di"], { ada: [7000], bo: [7500], cy: [7500], di: [9000] })).toEqual(["ada", "bo", "cy"]);
  });

  it("never saves a swimmer who did not try, however few did", () => {
    expect(rescuedBy(BREATH, ["ada", "bo", "cy"], { bo: [1] })).toEqual(["bo"]);
    expect(rescuedBy(BREATH, ["ada", "bo"], {})).toEqual([]);
    expect(rescuedBy(BREATH, [], {})).toEqual([]);
  });

  it.each([
    ["shoal", shoalOf(20), [24], [25]],
    ["signals", SIGNALS, [0, 1, 1, 2, 3, 3], [0, 1, 1, 2, 0, 0]],
    ["breath", BREATH, [7800], [7801]],
    ["steady", STEADY, [STEADY_MS / 2], [STEADY_MS / 2 - 1]],
  ])("asks a lone swimmer to come close: %s", (_name, challenge, close, far) => {
    expect(rescuedBy(challenge, ["ada"], { ada: close })).toEqual(["ada"]);
    expect(rescuedBy(challenge, ["ada"], { ada: far })).toEqual([]);
  });

  it("gets worse the earlier a signal slips", () => {
    expect(rescuedBy(SIGNALS, ["ada", "bo"], { ada: [1, 1, 1, 2, 3, 0], bo: [0, 1, 1, 2, 0, 0] })).toEqual(["bo"]);
  });
});

describe("ropes and crates", () => {
  it("drops whoever climbs the cut rope, and nobody else", () => {
    expect(rescuedBy(ROPES, ["ada", "bo", "cy", "di"], { ada: [1], bo: [0], cy: [0], di: [0] })).toEqual(["bo", "cy", "di"]);
    expect(rescuedBy(ROPES, ["ada"], { ada: [1] })).toEqual([]);
  });

  it("sinks a crate that three hang on to, or that hides a shark", () => {
    const attempts = { ada: [0], bo: [0], cy: [2], di: [2], eli: [2], fay: [4] };
    expect(rescuedBy(CRATES, Object.keys(attempts), attempts)).toEqual(["ada", "bo"]);
  });

  it("sets the traps where most of the room wanted them", () => {
    for (const rng of DEALS) {
      const ropes = withTraps({ type: "ropes", startedAt: 0, traps: [] }, { ada: [2], bo: [3], cy: [2] }, rng);
      expect(targetOf(ropes)).toEqual([2]);
      const crates = withTraps({ type: "crates", startedAt: 0, traps: [] }, { ada: [5], bo: [0], cy: [5], di: [0], eli: [1] }, rng);
      expect(new Set(targetOf(crates))).toEqual(new Set([0, 5]));
    }
  });

  it.each(["ropes", "crates"] as const)("leaves %s to luck when nobody chose, on spots of its own", (type) => {
    const traps = DEALS.map((rng) => targetOf(withTraps({ type, startedAt: 0, traps: [] }, {}, rng)));
    for (const spots of traps) {
      expect(spots).toHaveLength(type === "ropes" ? 1 : 2);
      expect(new Set(spots).size).toBe(spots.length);
    }
    expect(new Set(traps.flat()).size).toBe(SPOT_COUNTS[type]);
  });

  it("sets no trap in a challenge that has none", () => {
    expect(withTraps(BREATH, { ada: [1] }, createRng(1))).toBe(BREATH);
  });
});

describe("whose sabotage worked", () => {
  it("is whoever chose the trap a swimmer fell for", () => {
    const sabotage = { cy: [1], di: [4], eli: [0] };
    expect(saboteursOf(CRATES, sabotage, ["ada"], { ada: [1], bo: [2] })).toEqual(["cy"]);
    expect(saboteursOf(CRATES, sabotage, ["ada"], { ada: [3] })).toEqual([]);
  });

  it("is everyone who sent waves, once they kept a swimmer who tried in the water", () => {
    expect(saboteursOf(STEADY, { cy: [3], di: [1] }, ["ada"], { ada: [2000] })).toEqual(["cy", "di"]);
    expect(saboteursOf(STEADY, { cy: [3] }, [], { ada: [9000] })).toEqual([]);
    expect(saboteursOf(STEADY, { cy: [3] }, ["ada"], {})).toEqual([]);
  });
});
