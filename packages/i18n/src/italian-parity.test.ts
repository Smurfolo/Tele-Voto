// The `Dictionary` type holds Italian to English's keys, but nothing in it looks inside the
// strings: a dropped or misspelled {placeholder} type-checks and ships as a wrong sentence.
import { describe, expect, it } from "vitest";
import { en } from "./dictionary";
import { it as italian } from "./it";

type DictNode = string | { readonly [key: string]: DictNode };

/** Every leaf string as "dotted.path" and its text. */
function leaves(node: DictNode, path: string): [string, string][] {
  if (!(node instanceof Object)) return [[path, node]];
  return Object.entries(node).flatMap(([key, child]) => leaves(child, `${path}.${key}`));
}

function placeholders(text: string): Set<string> {
  return new Set(text.match(/\{\w+\}/gu));
}

function samePlaceholders(a: string, b: string): boolean {
  const [left, right] = [placeholders(a), placeholders(b)];
  return left.size === right.size && [...left].every((name) => right.has(name));
}

describe("en/it placeholder parity", () => {
  const translated = new Map(leaves(italian, "it"));
  const source = leaves(en, "it");

  it("translates every string", () => {
    expect(source.length).toBeGreaterThan(300);
    expect(new Set(translated.keys())).toEqual(new Set(source.map(([key]) => key)));
    expect([...translated].filter(([, text]) => text.trim() === "")).toEqual([]);
  });

  it("carries the same placeholders into every Italian string", () => {
    const mismatched = source
      .filter(([key, text]) => !samePlaceholders(text, translated.get(key) ?? ""))
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });
});
