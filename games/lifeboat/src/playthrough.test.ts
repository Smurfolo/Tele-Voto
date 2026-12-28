// Full-room playthroughs through the SDK's bot harness.
import { describe, expect, it } from "vitest";
import { runBotPlaythrough, viewsOfPlaythrough } from "@opg/sdk/testing";
import { facts, trivia } from "./fixtures/table";
import { lifeboat, lifeboatHostViewSchema, lifeboatPlayerViewSchema } from "./index";

const AWARD_IDS = ["know-it-all", "cat-lives", "sea-dog", "jaws", "rope-cutter"];

describe("Lifeboat played by bots", () => {
  it.each([3, 4, 5, 8])("finishes a game of %i with someone dropping out and coming back", (players) => {
    const result = runBotPlaythrough({ game: lifeboat, content: facts(), players, seed: 40 + players, disconnectRejoin: true });
    expect(result.finished).toBe(true);
    expect(result.rejoinedPlayerId).not.toBeNull();
    expect(Object.keys(result.scores)).toHaveLength(players);
    expect(Object.values(result.scores).some((score) => score > 0)).toBe(true);
    for (const award of result.awards) expect(AWARD_IDS).toContain(award.id);
  });

  it.each([3, 8])("finishes many different games of %i", (players) => {
    for (let seed = 1; seed <= 30; seed += 1) {
      expect(runBotPlaythrough({ game: lifeboat, content: facts(), players, seed }).finished).toBe(true);
    }
  });

  it("finishes the quick game, at a relaxed pace too", () => {
    for (const pace of ["normal", "relaxed"] as const) {
      expect(runBotPlaythrough({ game: lifeboat, content: facts(), players: 8, seed: 5, options: { length: "quick", pace } }).finished).toBe(true);
    }
  });

  it("finishes on general knowledge, and on hardly any questions at all", () => {
    expect(runBotPlaythrough({ game: lifeboat, content: trivia(), players: 4, seed: 3, options: { topic: "culture" } }).finished).toBe(true);
    expect(runBotPlaythrough({ game: lifeboat, content: facts(8), players: 4, seed: 3 }).finished).toBe(true);
  });

  it("sends only views the web app can read, unchanged", () => {
    for (const json of viewsOfPlaythrough({ game: lifeboat, content: facts(), players: 8, seed: 9 })) {
      const parsed = [lifeboatHostViewSchema, lifeboatPlayerViewSchema].map((schema) => schema.safeParse(JSON.parse(json)));
      expect(parsed.some(({ success, data }) => success && JSON.stringify(data).length === json.length)).toBe(true);
    }
  });
});
