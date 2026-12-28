import { expect, it } from "vitest";
import { en } from "@opg/i18n";
import { snapBackAwardCopy } from "./award-copy";

it.each([
  ["sweeper", 2, "Sharp Tongue", "Clean sweeps: 2"],
  ["crowd-pleaser", 9, "Crowd Pleaser", "Votes won: 9"],
  ["good-eye", 5, "Good Eye", "Winners picked: 5"],
])("names %s and says what it was for", (id, value, title, detail) => {
  expect(snapBackAwardCopy({ id, value }, en)).toEqual({ title, detail });
});

it("has nothing to say about an award it does not give", () => {
  expect(snapBackAwardCopy({ id: "word-thief", value: 1 }, en)).toBeNull();
});
