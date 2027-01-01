// Per-kind content merging, shared by in-memory sources and tests. A new content kind adds one
// entry here; the mapped type makes a missing entry a type error.
import { normalizeAnswer } from "./text";
import type {
  ContentItem,
  ContentKind,
  ContentOf,
  DrawingPrompt,
  Fact,
  GameContent,
  Superlative,
  ForbiddenCard,
  Trivia,
  WordPair,
} from "./types";

type Merger<K extends ContentKind> = (contents: readonly GameContent[]) => ContentOf<K>;

/**
 * What makes two items "the same" across packs, per kind. `word-pairs` reuses the exact
 * `crew` string the per-pack validator already treats as the unique key (packs already require
 * it lowercase). Facts, superlatives and drawing prompts don't have a cross-pack-unique `id`
 * (validated unique only within one pack), so their identity is the visible prompt a player
 * would recognize as a repeat, normalized the same way answers are compared elsewhere.
 */
function wordPairIdentity(item: WordPair): string {
  return item.crew;
}
function factIdentity(item: Fact): string {
  return normalizeAnswer(item.prompt);
}
function triviaIdentity(item: Trivia): string {
  return normalizeAnswer(item.prompt);
}
function superlativeIdentity(item: Superlative): string {
  return normalizeAnswer(item.prompt);
}
function drawingPromptIdentity(item: DrawingPrompt): string {
  return normalizeAnswer(item.prompt);
}
function promptIdentity(item: { prompt: string }): string {
  return normalizeAnswer(item.prompt);
}

function forbiddenCardIdentity(item: ForbiddenCard): string {
  return normalizeAnswer(item.word);
}

/**
 * The id a room remembers an item by between games. A word pair ships without an `id`, so its
 * `crew` word, already its identity above, stands in.
 */
export function contentItemId(item: ContentItem): string {
  return "crew" in item ? item.crew : item.id;
}

type Keep = (item: ContentItem) => boolean;

const CONTENT_FILTERS = {
  "word-pairs": (content, keep) => ({
    kind: "word-pairs",
    items: content.kind === "word-pairs" ? content.items.filter(keep) : [],
  }),
  facts: (content, keep) => ({
    kind: "facts",
    items: content.kind === "facts" ? content.items.filter(keep) : [],
  }),
  trivia: (content, keep) => ({
    kind: "trivia",
    items: content.kind === "trivia" ? content.items.filter(keep) : [],
  }),
  superlatives: (content, keep) => ({
    kind: "superlatives",
    items: content.kind === "superlatives" ? content.items.filter(keep) : [],
  }),
  "drawing-prompts": (content, keep) => ({
    kind: "drawing-prompts",
    items: content.kind === "drawing-prompts" ? content.items.filter(keep) : [],
  }),
  quips: (content, keep) => ({
    kind: "quips",
    items: content.kind === "quips" ? content.items.filter(keep) : [],
  }),
  problems: (content, keep) => ({
    kind: "problems",
    items: content.kind === "problems" ? content.items.filter(keep) : [],
  }),
  scraps: (content, keep) => ({
    kind: "scraps",
    items: content.kind === "scraps" ? content.items.filter(keep) : [],
  }),
  "forbidden-words": (content, keep) => ({
    kind: "forbidden-words",
    items: content.kind === "forbidden-words" ? content.items.filter(keep) : [],
  }),
} satisfies { [K in ContentKind]: (content: GameContent, keep: Keep) => ContentOf<K> };

/** The same payload with only the items `keep` accepts, in their original order. */
export function filterContent(content: GameContent, keep: Keep): GameContent {
  return CONTENT_FILTERS[content.kind](content, keep);
}

/** Keeps the first occurrence of each identity, in input order. */
function dedupeItems<T>(items: readonly T[], identityOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const kept: T[] = [];
  for (const item of items) {
    const key = identityOf(item);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(item);
  }
  return kept;
}

const CONTENT_MERGERS = {
  "word-pairs": (contents) => ({
    kind: "word-pairs",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "word-pairs" ? c.items : [])),
      wordPairIdentity,
    ),
  }),
  facts: (contents) => ({
    kind: "facts",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "facts" ? c.items : [])),
      factIdentity,
    ),
  }),
  trivia: (contents) => ({
    kind: "trivia",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "trivia" ? c.items : [])),
      triviaIdentity,
    ),
  }),
  superlatives: (contents) => ({
    kind: "superlatives",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "superlatives" ? c.items : [])),
      superlativeIdentity,
    ),
  }),
  "drawing-prompts": (contents) => ({
    kind: "drawing-prompts",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "drawing-prompts" ? c.items : [])),
      drawingPromptIdentity,
    ),
  }),
  quips: (contents) => ({
    kind: "quips",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "quips" ? c.items : [])),
      promptIdentity,
    ),
  }),
  problems: (contents) => ({
    kind: "problems",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "problems" ? c.items : [])),
      promptIdentity,
    ),
  }),
  scraps: (contents) => ({
    kind: "scraps",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "scraps" ? c.items : [])),
      promptIdentity,
    ),
  }),
  "forbidden-words": (contents) => ({
    kind: "forbidden-words",
    items: dedupeItems(
      contents.flatMap((c) => (c.kind === "forbidden-words" ? c.items : [])),
      forbiddenCardIdentity,
    ),
  }),
} satisfies { [K in ContentKind]: Merger<K> };

/**
 * Items of `kind` from every payload, in order, deduped by that kind's identity (first
 * occurrence wins); payloads of other kinds are skipped.
 */
export function mergeContent(
  kind: ContentKind,
  contents: readonly GameContent[],
): GameContent {
  return CONTENT_MERGERS[kind](contents);
}

/**
 * Dedupes a single already-merged payload, for a content source that joins packs itself
 * (e.g. one SQL query across several pack ids) instead of combining separate payloads.
 */
export function dedupeContent(content: GameContent): GameContent {
  return CONTENT_MERGERS[content.kind]([content]);
}
