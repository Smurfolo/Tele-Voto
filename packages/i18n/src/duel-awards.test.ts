import { expect, it } from "vitest";
import { en } from "./dictionary";
import { duelAwardCopy } from "./duel-awards";

it.each([
  ["sweeper", "Sharp Tongue", "Clean sweeps: 3"],
  ["crowd-pleaser", "Crowd Pleaser", "Votes won: 3"],
  ["good-eye", "Good Eye", "Winners picked: 3"],
])("names the %s award and counts what it was for", (id, title, detail) => {
  expect(duelAwardCopy({ id, value: 3 }, en)).toEqual({ title, detail });
});

it("knows no other award", () => {
  expect(duelAwardCopy({ id: "muse", value: 3 }, en)).toBeNull();
});
