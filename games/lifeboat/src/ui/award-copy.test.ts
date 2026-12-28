import { expect, it as test } from "vitest";
import { en } from "@opg/i18n";
import { lifeboatAwardCopy } from "./award-copy";

const award = (id: string) => ({ id, playerIds: ["p1"], value: 3 });

test.each([
  ["know-it-all", "Walking Encyclopedia", "Right answers: 3"],
  ["cat-lives", "Seven Lives", "Times back aboard: 3"],
  ["sea-dog", "Sea Dog", "Times in the water: 3"],
  ["jaws", "Terror of the Seas", "Bites: 3"],
  ["rope-cutter", "Trusted Friend", "Sabotages that worked: 3"],
])("puts %s into words", (id, title, detail) => {
  expect(lifeboatAwardCopy(award(id), en)).toEqual({ title, detail });
});

test("has none for an award of another game", () => {
  expect(lifeboatAwardCopy(award("pen-of-the-people"), en)).toBeNull();
});
