// Full-room playthroughs through the SDK's bot harness.
import { describe, expect, it } from "vitest";
import { runBotPlaythrough, viewsOfPlaythrough } from "@opg/sdk/testing";
import { tongueHostViewSchema, tonguePlayerViewSchema, tongueTied } from "./index";

const CONTENT = {
  kind: "forbidden-words" as const,
  items: Array.from({ length: 80 }, (_, at) => ({ id: `card-${at}`, word: `word ${at}`, forbidden: ["a", "b", "c", "d", "e"] })),
};

const AWARD_IDS = ["golden-voice", "sharp-ears", "big-mouth"];

describe("Tongue Tied played by bots", () => {
  it.each([4, 5, 8])("finishes a game of %i with someone dropping out and coming back", (players) => {
    const result = runBotPlaythrough({ game: tongueTied, content: CONTENT, players, seed: 40 + players, disconnectRejoin: true });
    expect(result.finished).toBe(true);
    expect(result.rejoinedPlayerId).not.toBeNull();
    expect(Object.keys(result.scores)).toHaveLength(players);
    // Everyone in a team scores the same, so the room holds two scores at most.
    expect(new Set(Object.values(result.scores)).size).toBeLessThanOrEqual(2);
    expect(result.awards.length).toBeGreaterThan(0);
    for (const award of result.awards) expect(AWARD_IDS).toContain(award.id);
  });

  // The harness holds every phone's stage to the TV's own view, all game long.
  it("finishes with phones only", () => {
    const result = runBotPlaythrough({ game: tongueTied, content: CONTENT, players: 6, seed: 12, sharedScreen: false });
    expect(result.finished).toBe(true);
  });

  it("sends only views the web app can read, unchanged", () => {
    for (const json of viewsOfPlaythrough({ game: tongueTied, content: CONTENT, players: 5, seed: 9 })) {
      const parsed = [tongueHostViewSchema, tonguePlayerViewSchema].map((schema) => schema.safeParse(JSON.parse(json)));
      expect(parsed.some(({ success, data }) => success && JSON.stringify(data).length === json.length)).toBe(true);
    }
  });
});
