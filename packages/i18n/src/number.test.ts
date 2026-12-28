// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { formatNumber } from "./number";

describe("formatNumber", () => {
  afterEach(() => {
    document.documentElement.lang = "";
  });

  it.each([
    ["en", "1,500"],
    ["it", "1,500"],
    ["it", "1.500"],
  ])("groups thousands the way %s does", (lang, expected) => {
    document.documentElement.lang = lang;
    expect(formatNumber(1500)).toBe(expected);
  });

  it("leaves small scores alone", () => {
    document.documentElement.lang = "it";
    expect(formatNumber(500)).toBe("500");
  });
});
