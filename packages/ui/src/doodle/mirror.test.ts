import { afterEach, describe, expect, it, vi } from "vitest";
import type { Doodle, Stroke } from "@opg/sdk";
import { readDoodleMirror, restoreDoodleMirror, writeDoodleMirror } from "./mirror";

const KEY = "opg:test:BKTZ:5000:d1";
const STROKE: Stroke = { c: 0, d: 20, g: 0, p: [5, 5, 1, 1] };
const TWO: Doodle = { v: 1, s: [STROKE, STROKE] };

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("the drawing's copy on the phone", () => {
  it("comes back as it was written", () => {
    writeDoodleMirror(KEY, TWO);
    expect(readDoodleMirror(KEY)).toEqual(TWO);
    expect(readDoodleMirror("opg:test:BKTZ:9000:d1")).toBeNull();
  });

  it("is ignored when it is not a drawing", () => {
    window.localStorage.setItem(KEY, "{oops");
    expect(readDoodleMirror(KEY)).toBeNull();
    window.localStorage.setItem(KEY, JSON.stringify({ v: 1, s: "nope" }));
    expect(readDoodleMirror(KEY)).toBeNull();
  });

  it("is restored level with the room or ahead of it, never behind", () => {
    writeDoodleMirror(KEY, TWO);
    expect(restoreDoodleMirror(KEY, 1)).toEqual(TWO);
    expect(restoreDoodleMirror(KEY, 2)).toEqual(TWO);
    expect(restoreDoodleMirror(KEY, 3)).toBeUndefined();
  });

  it("keeps the eight newest drawings and nothing older", () => {
    window.localStorage.setItem("opg:host:BKTZ", "token");
    for (let n = 1; n <= 8; n += 1) writeDoodleMirror(`${KEY}:${n}`, TWO);
    writeDoodleMirror(`${KEY}:1`, TWO);
    writeDoodleMirror(`${KEY}:9`, TWO);
    expect(readDoodleMirror(`${KEY}:1`)).toEqual(TWO);
    expect(readDoodleMirror(`${KEY}:2`)).toBeNull();
    expect(readDoodleMirror(`${KEY}:9`)).toEqual(TWO);
    expect(window.localStorage.getItem("opg:host:BKTZ")).toBe("token");
  });

  it("does without storage that throws", () => {
    writeDoodleMirror(KEY, TWO);
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => writeDoodleMirror(KEY, TWO)).not.toThrow();
    expect(restoreDoodleMirror(KEY, 0)).toBeUndefined();
  });
});
