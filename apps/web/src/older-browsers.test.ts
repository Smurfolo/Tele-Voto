import { describe, expect, it } from "vitest";
import { CharacterSegmenter, FOUR_SIDES, itemAt, supportOlderBrowsers } from "./older-browsers";

describe("itemAt", () => {
  it.each([0, 2, -1, -3, 3, -4, Number.NaN, 1.7])("reads index %s as the built-in at() does", (index) => {
    const list = ["a", "b", "c"];
    expect(itemAt(list, index)).toBe(list.at(index));
  });
});

describe("CharacterSegmenter", () => {
  it.each(["perché", "perche\u0301", "Ciao 👋🏽!", "👩‍👩‍👧 in gita", "", "due\nrighe"])(
    "splits %j as Intl.Segmenter does",
    (text) => {
      const expected = [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
      expect(new CharacterSegmenter().segment(text).map(({ segment }) => segment)).toEqual(expected);
    },
  );
});

describe("FOUR_SIDES", () => {
  it("sets all four sides", () => {
    const { style } = document.createElement("div");
    FOUR_SIDES.set?.call(style, "-20px");
    expect([style.top, style.right, style.bottom, style.left]).toEqual(["-20px", "-20px", "-20px", "-20px"]);
  });
});

const builtIns = () => [
  Object.getOwnPropertyDescriptor(Array.prototype, "at"),
  Object.getOwnPropertyDescriptor(Object, "hasOwn"),
  Object.getOwnPropertyDescriptor(Intl, "Segmenter"),
];

describe("supportOlderBrowsers", () => {
  it("leaves a browser that has everything as it was", () => {
    const before = builtIns();
    supportOlderBrowsers();
    expect(builtIns()).toEqual(before);
  });

  it("adds Object.hasOwn where it is missing", () => {
    const original = Object.getOwnPropertyDescriptor(Object, "hasOwn");
    Reflect.deleteProperty(Object, "hasOwn");
    supportOlderBrowsers();
    const found = [Object.hasOwn({ a: 1 }, "a"), Object.hasOwn({ a: 1 }, "toString")];
    if (original) Object.defineProperty(Object, "hasOwn", original);
    expect(found).toEqual([true, false]);
  });
});
