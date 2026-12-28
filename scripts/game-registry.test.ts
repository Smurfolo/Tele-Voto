// A game is registered by hand in several places: the Worker serves it, the web app draws it, the
// landing page sells it and the dev gallery measures it. Miss one and nothing else says so, because
// a suite that walks a list passes on whatever the list holds. The Worker's list is what a room can
// play, so every other one is held to it here. The apps don't import each other, so this lives
// outside both.
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { SCREENS } from "../apps/web/src/dev/screens";
import { LANDING_GAMES, REGISTERED_GAME_IDS } from "../apps/web/src/games";
import { GAMES } from "../apps/worker/src/games";
import { en, gameBlurb, gameLandingBlurb, gameName, it as italian } from "../packages/i18n/src/index";

const SERVED = GAMES.map((game) => game.id).toSorted();

function gameFolders(): string[] {
  return fs
    .readdirSync(new URL("../games", import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function galleryGames(): string[] {
  return [...new Set(SCREENS.flatMap((screen) => (screen.kind === "game" ? [screen.gameId] : [])))];
}

describe("every list of games has the games the Worker serves", () => {
  it.each([
    ["the folders in games/", gameFolders()],
    ["the web app's screens (GAME_REGISTRY in apps/web/src/games.tsx)", REGISTERED_GAME_IDS],
    ["the landing page (LANDING_GAMES in apps/web/src/games.tsx)", LANDING_GAMES.map((game) => game.id)],
    ["the dev gallery (SOURCES in apps/web/src/dev/screens.ts)", galleryGames()],
  ])("%s", (_list, ids) => {
    expect(ids.toSorted()).toEqual(SERVED);
  });
});

describe("every game the Worker serves is named in both languages", () => {
  it.each(GAMES.map((game) => game.id))("%s", (id) => {
    for (const t of [en, italian]) {
      expect(gameName(t, id, "")).not.toBe("");
      expect(gameBlurb(t, id, "")).not.toBe("");
      expect(gameLandingBlurb(t, id, "")).not.toBe("");
    }
  });
});
