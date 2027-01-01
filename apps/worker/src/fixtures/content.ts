import type { ContentKind, GameContent } from "@opg/sdk";

/** `count` made-up items of every kind. */
export function makeContent(count: number) {
  const numbers = Array.from({ length: count }, (_, i) => i);
  return {
    "word-pairs": { kind: "word-pairs", items: numbers.map((i) => ({ crew: `crew${i}`, decoy: `decoy${i}` })) },
    facts: {
      kind: "facts",
      items: numbers.map((i) => ({
        id: `fact-${i}`,
        prompt: `Fact ${i} is ____.`,
        answer: `answer ${i}`,
        alternates: [],
        decoys: ["one lie", "two lies", "three lies"],
        source: { title: "Source", url: "https://example.org" },
      })),
    },
    trivia: {
      kind: "trivia",
      items: numbers.map((i) => ({
        id: `t-${i}`,
        prompt: `question ${i}?`,
        answer: `answer ${i}`,
        decoys: ["one lie", "two lies", "three lies"],
        source: { title: "Source", url: "https://example.org" },
      })),
    },
    superlatives: { kind: "superlatives", items: numbers.map((i) => ({ id: `s-${i}`, prompt: `do thing ${i}` })) },
    "drawing-prompts": {
      kind: "drawing-prompts",
      items: numbers.map((i) => ({ id: `d-${i}`, prompt: `a thing ${i}`, houseTitles: ["a lamp", "a tree", "a sock"] })),
    },
    quips: { kind: "quips", items: numbers.map((i) => ({ id: `q-${i}`, prompt: `joke ${i}` })) },
    problems: { kind: "problems", items: numbers.map((i) => ({ id: `p-${i}`, prompt: `problem ${i}` })) },
    scraps: {
      kind: "scraps",
      items: numbers.map((i) => ({ id: `c-${i}`, prompt: `excuse ${i}`, openers: [`one ${i}`, `two ${i}`, `three ${i}`], glue: ["the", "a", "is", "not"] })),
    },
    "forbidden-words": {
      kind: "forbidden-words",
      items: numbers.map((i) => ({ id: `w-${i}`, word: `word ${i}`, forbidden: ["one", "two", "three", "four", "five"] })),
    },
  } satisfies Record<ContentKind, GameContent>;
}
