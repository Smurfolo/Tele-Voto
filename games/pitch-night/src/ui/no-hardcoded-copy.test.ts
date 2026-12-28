// Every word a player reads comes from the dictionary, never from the screens themselves.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/** A JSX text node: letters immediately between a closing `>` and an opening `</`. */
const TEXT_NODE = />[A-Z][^<>{}\n]{1,80}<\//g;
/** Words typed after a `{expression}`, in the same JSX text run. */
const TRAILING_WORDS = /\}\)?\}?[ \t]+[A-Za-z]{3,}(?: [A-Za-z]{2,})*[ \t]*(?:<\/|\n)/g;

it.each(["Host.tsx", "HostPitch.tsx", "HostMarket.tsx", "HostResult.tsx", "Phone.tsx", "PhoneDraw.tsx", "PhoneInvest.tsx", "PhoneResult.tsx"])("%s has no words of its own", (file) => {
  const source = readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
  expect([...source.matchAll(TEXT_NODE), ...source.matchAll(TRAILING_WORDS)].map(([text]) => text)).toEqual([]);
});
