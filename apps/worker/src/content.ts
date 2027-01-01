import type { Rating } from "@opg/protocol";
import { dedupeContent } from "@opg/sdk";
import type {
  ContentKind,
  ContentOf,
  ContentSource,
  DrawingPrompt,
  Fact,
  GameContent,
  PackMeta,
  Problem,
  Quip,
  Scrap,
  Superlative,
  ForbiddenCard,
  Trivia,
  WordPair,
} from "@opg/sdk";

/** A row of the `packs` table, as selected by PACKS_SQL. */
export interface PackRow {
  id: string;
  name: string;
  kind: ContentKind;
  rating: Rating;
  language: string;
  item_count: number;
  /** 1 for an extra, which a new room starts with turned off. */
  starts_off: 0 | 1;
}

/** A row of `pack_items`, as selected by itemsSql. */
export interface ItemRow {
  data: string;
}

/** The packs a room starts with come first, then the extras. */
export const PACKS_SQL =
  "SELECT id, name, kind, rating, language, item_count, starts_off FROM packs ORDER BY starts_off, id";

/** Item query for the enabled packs of one game kind, in a stable order. */
export function itemsSql(packIds: string[]): string {
  const placeholders = packIds.map(() => "?").join(", ");
  return `SELECT i.data AS data
            FROM pack_items i
            JOIN packs p ON p.id = i.pack_id
           WHERE i.pack_id IN (${placeholders}) AND p.kind = ?
           ORDER BY i.pack_id, i.idx`;
}

/** Bind values for itemsSql: the pack ids, then the kind. */
export function itemsParams(packIds: string[], kind: ContentKind): string[] {
  return [...packIds, kind];
}

/** The two row queries the content source needs; the Worker backs them with D1, tests with memory. */
export interface PackReader {
  packs(): Promise<PackRow[]>;
  items(packIds: string[], kind: ContentKind): Promise<ItemRow[]>;
}

/** Content access over a PackReader: pack catalog in, merged game items out. */
export function createContentSource(reader: PackReader): ContentSource {
  return {
    async listPacks(): Promise<PackMeta[]> {
      return (await reader.packs()).map(toPackMeta);
    },

    async loadContent(
      kind: ContentKind,
      packIds: string[],
    ): Promise<GameContent> {
      // No enabled packs: skip the query, the game start fails on empty content.
      if (packIds.length === 0) return contentFromRows(kind, []);
      // Enabled packs can share an item (a duplicate isn't caught by per-pack validation);
      // dedupe here so a game never draws the same round twice. Rows come back ordered by
      // pack id (itemsSql), so the surviving copy is deterministic for a given pack selection.
      return dedupeContent(contentFromRows(kind, await reader.items(packIds, kind)));
    },
  };
}

function toPackMeta(row: PackRow): PackMeta {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    rating: row.rating,
    language: row.language,
    itemCount: row.item_count,
    ...(row.starts_off === 1 && { startsOff: true }),
  };
}

/** Rows to a content payload, one entry per kind; a missing kind is a type error. */
const CONTENT_FROM_ROWS = {
  "word-pairs": (rows) => ({ kind: "word-pairs", items: rows.map(wordPairFromRow) }),
  facts: (rows) => ({ kind: "facts", items: rows.map(factFromRow) }),
  trivia: (rows) => ({ kind: "trivia", items: rows.map(triviaFromRow) }),
  superlatives: (rows) => ({
    kind: "superlatives",
    items: rows.map(superlativeFromRow),
  }),
  "drawing-prompts": (rows) => ({
    kind: "drawing-prompts",
    items: rows.map(drawingPromptFromRow),
  }),
  quips: (rows) => ({ kind: "quips", items: rows.map(quipFromRow) }),
  problems: (rows) => ({ kind: "problems", items: rows.map(quipFromRow) }),
  scraps: (rows) => ({ kind: "scraps", items: rows.map(scrapFromRow) }),
  "forbidden-words": (rows) => ({ kind: "forbidden-words", items: rows.map(forbiddenCardFromRow) }),
} satisfies { [K in ContentKind]: (rows: ItemRow[]) => ContentOf<K> };

function contentFromRows(kind: ContentKind, rows: ItemRow[]): GameContent {
  return CONTENT_FROM_ROWS[kind](rows);
}

function wordPairFromRow(row: ItemRow): WordPair {
  const item = parseItem(row.data);
  if ("crew" in item) return item;
  throw new Error("pack item is not a word pair");
}

function factFromRow(row: ItemRow): Fact {
  const item = parseItem(row.data);
  if ("alternates" in item) return item;
  throw new Error("pack item is not a fact");
}

function triviaFromRow(row: ItemRow): Trivia {
  const item = parseItem(row.data);
  if ("answer" in item) return item;
  throw new Error("pack item is not a question");
}

/** True for an item that is a prompt and nothing else: a superlative, a quip or a problem. */
function isBarePrompt(item: PackItem): item is Superlative {
  return "prompt" in item && !("answer" in item) && !("houseTitles" in item) && !("openers" in item);
}

/** A quip or a problem: both are a prompt and nothing else. */
function quipFromRow(row: ItemRow): Quip & Problem {
  const item = parseItem(row.data);
  if (isBarePrompt(item)) return item;
  throw new Error("pack item is not a prompt");
}

function scrapFromRow(row: ItemRow): Scrap {
  const item = parseItem(row.data);
  if ("openers" in item) return item;
  throw new Error("pack item is not a scrap");
}

function forbiddenCardFromRow(row: ItemRow): ForbiddenCard {
  const item = parseItem(row.data);
  if ("forbidden" in item) return item;
  throw new Error("pack item is not a card of forbidden words");
}

function superlativeFromRow(row: ItemRow): Superlative {
  const item = parseItem(row.data);
  if (isBarePrompt(item)) return item;
  throw new Error("pack item is not a superlative");
}

function drawingPromptFromRow(row: ItemRow): DrawingPrompt {
  const item = parseItem(row.data);
  if ("prompt" in item && "houseTitles" in item) return item;
  throw new Error("pack item is not a drawing prompt");
}

type PackItem = WordPair | Fact | Superlative | DrawingPrompt | Scrap | ForbiddenCard;

/** Parses one pack item; malformed JSON aborts the game start (fail loudly). */
function parseItem(data: string): PackItem {
  try {
    const item: PackItem = JSON.parse(data);
    return item;
  } catch {
    throw new Error("pack item is not valid JSON");
  }
}
