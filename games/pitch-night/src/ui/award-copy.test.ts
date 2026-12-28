import { expect, it } from "vitest";
import { en } from "@opg/i18n";
import { pitchNightAwardCopy } from "./award-copy";

it.each([
  ["golden-idea", 9, "Golden Idea", "Coins raised: 9"],
  ["silver-tongue", 4, "Silver Tongue", "Coins talked out of the room: 4"],
  ["all-in", 5, "All In", "Every coin on one gadget"],
])("names %s and says what it was for", (id, value, title, detail) => {
  expect(pitchNightAwardCopy({ id, playerIds: ["p1"], value }, en)).toEqual({ title, detail });
});

it("has nothing to say about an award it does not give", () => {
  expect(pitchNightAwardCopy({ id: "word-thief", playerIds: ["p1"], value: 1 }, en)).toBeNull();
});
