import { describe, expect, it } from "vitest";
import { directionFor, pickPluralByCount } from "./locale";

describe("directionFor", () => {
  it("is ltr for English", () => {
    expect(directionFor("en")).toBe("ltr");
  });
});

describe("pickPluralByCount", () => {
  const forms = { one: "{count} vote", other: "{count} votes" };

  it("picks one for a count of 1", () => {
    expect(pickPluralByCount(1, forms)).toBe("{count} vote");
  });

  it("falls back to other for 2 when no two form exists", () => {
    expect(pickPluralByCount(2, forms)).toBe("{count} votes");
  });

  it("uses a two form for a count of 2 when supplied", () => {
    expect(pickPluralByCount(2, { ...forms, two: "{count} pair" })).toBe("{count} pair");
  });

  it("picks other for larger counts", () => {
    expect(pickPluralByCount(5, forms)).toBe("{count} votes");
  });
});
