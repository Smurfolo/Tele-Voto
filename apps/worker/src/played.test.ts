import { describe, expect, it, vi } from "vitest";
import { connectHost, FakePlayed, joinPlayer, makeHub, send } from "./fixtures/hub";
import { createPlayedLog } from "./played";

/** Enough for two whole games without a repeat. */
const PAIRS = Array.from({ length: 20 }, (_, i) => ({ crew: `crew ${i}`, decoy: `decoy ${i}` }));

/** Opens a room, seats three players and starts Imposter, which deals word pairs. */
async function playOneGame(played: FakePlayed) {
  const room = makeHub(undefined, played);
  room.content.wordPairs = PAIRS;
  await room.hub.init("BKTZ", "host-token");
  await connectHost(room);
  const ada = await joinPlayer(room, "Ada");
  await joinPlayer(room, "Bo");
  await joinPlayer(room, "Cy");
  await send(room.hub, ada, { t: "start-game" });
  return room;
}

function idsIn(played: FakePlayed): string[] {
  return played.rows.get("word-pairs")?.split("\n") ?? [];
}

describe("what every room has played", () => {
  it("carries over to the next room, which deals what is still new", async () => {
    const played = new FakePlayed();
    await playOneGame(played);
    const first = idsIn(played);
    await playOneGame(played);
    expect(idsIn(played).slice(0, first.length)).toEqual(first);
    // As many again, and none of them twice.
    expect(first.length).toBeGreaterThan(0);
    expect(new Set(idsIn(played)).size).toBe(first.length * 2);
  });

  it("never keeps a game from starting when it cannot be read or written", async () => {
    const complaint = vi.spyOn(console, "error").mockImplementation(() => {});
    const played = new FakePlayed();
    played.fails = true;
    const room = await playOneGame(played);
    expect(room.storage.stored?.data).toMatch(/"phase":"in-game"/u);
    expect(complaint).toHaveBeenCalled();
    complaint.mockRestore();
  });

  it("has nothing to recall for a kind nobody has played", async () => {
    await expect(createPlayedLog(new FakePlayed()).recall("quips")).resolves.toEqual([]);
  });
});
