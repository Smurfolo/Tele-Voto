import { expect, it } from "vitest";
import type { Doodle } from "@opg/sdk";
import { thumbnailOf } from "./thumbnail";

const sumOf = (points: readonly number[], from: number) => points.filter((_, at) => at % 2 === from).reduce((sum, value) => sum + value, 0);

it("draws the same line through fewer points, ending where it ended", () => {
  const wobble = [100, 200, ...Array.from({ length: 60 }, (_, at) => (at % 2 === 0 ? 5 : 3))];
  const doodle: Doodle = { v: 1, s: [{ c: 2, d: 300, g: 40, p: wobble }] };
  const [stroke] = thumbnailOf(doodle).s;
  expect(stroke).toMatchObject({ c: 2, d: 300, g: 40 });
  expect(stroke?.p.length).toBeLessThan(wobble.length / 2);
  expect(stroke?.p.slice(0, 2)).toEqual([100, 200]);
  expect([sumOf(stroke?.p ?? [], 0), sumOf(stroke?.p ?? [], 1)]).toEqual([sumOf(wobble, 0), sumOf(wobble, 1)]);
});

it("keeps a dot and a long straight line as they are", () => {
  const doodle: Doodle = { v: 1, s: [{ c: 0, d: 20, g: 0, p: [10, 10] }, { c: 0, d: 20, g: 0, p: [10, 10, 400, 0] }] };
  expect(thumbnailOf(doodle)).toEqual(doodle);
});
