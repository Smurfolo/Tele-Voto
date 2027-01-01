import { expect, it } from "vitest";
import { en } from "@opg/i18n";
import { tongueTiedAwardCopy } from "./award-copy";

it.each([
  ["golden-voice", 9, "Golden Voice", "Words guessed: 9"],
  ["sharp-ears", 3, "Sharp Ears", "Forbidden words caught: 3"],
  ["big-mouth", 2, "Big Mouth", "Forbidden words said: 2"],
])("names %s and says what it was for", (id, value, title, detail) => {
  expect(tongueTiedAwardCopy({ id, value }, en)).toEqual({ title, detail });
});

it("has nothing to say about an award it does not give", () => {
  expect(tongueTiedAwardCopy({ id: "sweeper", value: 1 }, en)).toBeNull();
});
