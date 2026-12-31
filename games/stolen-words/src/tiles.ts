// Turning what the room wrote into tiles, and tiles back into an answer.
import type { PlayerId } from "@opg/protocol";
import type { Duel, Rng } from "@opg/sdk";
import { COMPOSED_MAX_LENGTH, GLUE_TILES, MAX_TILES, STOLEN_TILES, WORD_MAX_LENGTH, type Opener, type Tile } from "./state";

/** Punctuation around a word, not inside it: "l'ho" keeps its apostrophe. */
const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’]+$/gu;

/** The words of one sentence. A phone capitalises the first, so that one goes back to lowercase. */
export function wordsOf(sentence: string): string[] {
  return sentence
    .split(/\s+/u)
    .map((word, index) => {
      const bare = word.replace(EDGES, "");
      return index === 0 ? bare.toLowerCase() : bare;
    })
    .filter((word) => word !== "" && word.length <= WORD_MAX_LENGTH);
}

/** Keeps the first tile of each word, however it is capitalised. */
function withoutRepeats(tiles: readonly Tile[]): Tile[] {
  const seen = new Set<string>();
  return tiles.filter(({ text }) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** What an unanswered question gives instead of a reply: its own words, which are nobody's. */
function tilesFrom({ playerId, question, reply }: Opener): Tile[] {
  if (reply === null) return wordsOf(question).map((text) => ({ text, by: null }));
  return wordsOf(reply).map((text) => ({ text, by: playerId }));
}

/** One author's board: words from everyone but them, then the small words that hold a sentence together. */
export function boardFor(playerId: PlayerId, openers: readonly Opener[], glue: readonly string[], rng: Rng): Tile[] {
  const others = openers.filter((opener) => opener.playerId !== playerId).flatMap(tilesFrom);
  // Lent words first, so a word somebody wrote is theirs even when a question holds it too.
  const lent = withoutRepeats([...rng.shuffle(others.filter(({ by }) => by !== null)), ...rng.shuffle(others.filter(({ by }) => by === null))]);
  const small = rng.shuffle(glue).slice(0, GLUE_TILES);
  return withoutRepeats([...lent.slice(0, STOLEN_TILES), ...small.map((text) => ({ text, by: null }))]);
}

/** The tiles picked, in order, or null when the pick is not one a phone could make. */
export function pickedTiles(board: readonly Tile[], picks: readonly number[]): Tile[] | null {
  if (picks.length === 0 || picks.length > MAX_TILES || new Set(picks).size < picks.length) return null;
  const tiles = picks.flatMap((pick) => board[pick] ?? []);
  return tiles.length === picks.length && sentenceOf(tiles.map(({ text }) => text)).length <= COMPOSED_MAX_LENGTH ? tiles : null;
}

export function sentenceOf(words: readonly string[]): string {
  const line = words.join(" ");
  return line.slice(0, 1).toUpperCase() + line.slice(1);
}

/** The duel with one side's lenders noted beside its answer, and which words they lent. */
export function withLenders(duel: Duel, side: 0 | 1, tiles: readonly Tile[]): Duel {
  const before = duel.lenders ?? [{}, {}];
  const counts = Object.fromEntries(
    tiles.flatMap(({ by }) => (by === null ? [] : [[by, tiles.filter((tile) => tile.by === by).length] as const])),
  );
  // A tile may hold more than one word, and the answer is read back a word at a time.
  const words = tiles.flatMap(({ text, by }) => text.split(" ").map(() => by));
  const wordsBefore = duel.wordsBy ?? [[], []];
  return {
    ...duel,
    lenders: side === 0 ? [counts, before[1]] : [before[0], counts],
    wordsBy: side === 0 ? [words, wordsBefore[1]] : [wordsBefore[0], words],
  };
}
