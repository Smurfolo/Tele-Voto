import { describe, expect, it } from "vitest";
import { en } from "./dictionary";
import { it as italian } from "./it";
import { gameBlurb, gameLandingBlurb, gameName } from "./game-copy";

// Games depend on this package, so it cannot ask which ones there are. scripts/game-registry.test.ts
// holds every game the Worker serves to having a name and both blurbs here, in each language.
describe("game copy", () => {
  it("names a shipped game in the language on screen", () => {
    expect(gameName(italian, "lifeboat", "Lifeboat")).toBe("Si Salvi Chi Sa");
    expect(gameName(italian, "real-or-nah", "Real or Nah")).toBe("Contaballe");
    expect(gameName(en, "doodle-bluff", "x")).toBe("Doodle Bluff");
  });

  it("falls back to the server's text for a game it has no copy for", () => {
    expect(gameName(italian, "mystery", "Mystery")).toBe("Mystery");
    expect(gameBlurb(italian, "mystery", "A mystery")).toBe("A mystery");
    expect(gameLandingBlurb(italian, "mystery", "A mystery")).toBe("A mystery");
  });
});
