import type { Dictionary } from "./dictionary";

interface GameCopy {
  title: string;
  blurb: string;
  landingBlurb: string;
}

/**
 * A shipped game's name and blurbs in the UI language, or undefined for an id this build has
 * no copy for. The server sends English `name` and `blurb` for every game; showing those in a
 * translated picker, then a translated title once the game starts, split one game across two names.
 */
function copyFor(t: Dictionary, id: string): GameCopy | undefined {
  const copies = new Map<string, GameCopy>([
    ["imposter", t.imposter],
    ["real-or-nah", t.realOrNah],
    ["most-likely-to", t.mostLikelyTo],
    ["doodle-bluff", t.doodleBluff],
    ["sketch-phone", t.sketchPhone],
    ["snap-back", t.snapBack],
    ["pitch-night", t.pitchNight],
    ["stolen-words", t.stolenWords],
    ["lifeboat", t.lifeboat],
    ["tongue-tied", t.tongueTied],
  ]);
  return copies.get(id);
}

/** The game's name in the UI language; `fallback` (the server's) for an unknown game. */
export function gameName(t: Dictionary, id: string, fallback: string): string {
  return copyFor(t, id)?.title ?? fallback;
}

/** The game's one-line description for the picker, in the UI language. */
export function gameBlurb(t: Dictionary, id: string, fallback: string): string {
  return copyFor(t, id)?.blurb ?? fallback;
}

/** The shorter description the landing page shows, in the UI language. */
export function gameLandingBlurb(t: Dictionary, id: string, fallback: string): string {
  return copyFor(t, id)?.landingBlurb ?? fallback;
}

export type GameRules = Dictionary["rules"]["imposter"];

/** How the game is played, in the UI language; undefined for an unknown game. */
export function gameRules(t: Dictionary, id: string): GameRules | undefined {
  const { rules } = t;
  const byId = new Map<string, GameRules>([
    ["imposter", rules.imposter],
    ["real-or-nah", rules.realOrNah],
    ["most-likely-to", rules.mostLikelyTo],
    ["doodle-bluff", rules.doodleBluff],
    ["sketch-phone", rules.sketchPhone],
    ["snap-back", rules.snapBack],
    ["pitch-night", rules.pitchNight],
    ["stolen-words", rules.stolenWords],
    ["lifeboat", rules.lifeboat],
    ["tongue-tied", rules.tongueTied],
  ]);
  return byId.get(id);
}
