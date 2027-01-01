// Full-room playthroughs through the SDK's bot harness.
import { describe, expect, it } from "vitest";
import { runBotPlaythrough, viewsOfPlaythrough } from "@opg/sdk/testing";
import { stolenHostViewSchema, stolenPlayerViewSchema, stolenWords } from "./index";

const CONTENT = {
  kind: "scraps" as const,
  items: Array.from({ length: 24 }, (_, i) => ({
    id: `item-${i}`,
    prompt: `prompt number ${i}`,
    openers: [`first question ${i}`, `second question ${i}`, `third question ${i}`],
    glue: ["the", "a", "of", "to", "with", "and", "but", "not", "is", "my"],
  })),
};

const AWARD_IDS = ["sweeper", "crowd-pleaser", "good-eye"];

describe("Stolen Words played by bots", () => {
  it.each([3, 4, 5, 8])("finishes a game of %i with someone dropping out and coming back", (players) => {
    const result = runBotPlaythrough({ game: stolenWords, content: CONTENT, players, seed: 40 + players, disconnectRejoin: true });
    expect(result.finished).toBe(true);
    expect(result.rejoinedPlayerId).not.toBeNull();
    expect(Object.keys(result.scores)).toHaveLength(players);
    expect(Object.values(result.scores).some((score) => score > 0)).toBe(true);
    for (const award of result.awards) expect(AWARD_IDS).toContain(award.id);
  });

  it("finishes with phones only", () => {
    expect(runBotPlaythrough({ game: stolenWords, content: CONTENT, players: 5, seed: 12, sharedScreen: false }).finished).toBe(true);
  });

  it("sends only views the web app can read, unchanged", () => {
    for (const json of viewsOfPlaythrough({ game: stolenWords, content: CONTENT, players: 4, seed: 9 })) {
      const parsed = [stolenHostViewSchema, stolenPlayerViewSchema].map((schema) => schema.safeParse(JSON.parse(json)));
      expect(parsed.some(({ success, data }) => success && JSON.stringify(data).length === json.length)).toBe(true);
    }
  });
});
