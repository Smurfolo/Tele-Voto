import { expect, it } from "vitest";
import { atMostFull } from "./at-most-full";

it("falls back to the bare width where CSS min() is unknown", () => {
  expect([atMostFull(240, true), atMostFull(240, false)]).toEqual(["min(240px, 100%)", "240px"]);
});
