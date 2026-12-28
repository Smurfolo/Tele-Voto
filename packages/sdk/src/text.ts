// Shared answer normalization: the one definition every game compares typed text with
// (Imposter's last chance, Real or Nah's lies, Doodle Bluff's titles). scripts/pack-rules.mjs
// cannot import TypeScript and keeps a copy; scripts/pack-rules.test.ts fails if they diverge.

/** Apostrophes and backtick join a word ("dont" is "don't"), not split it. */
const APOSTROPHES = /['\u2018\u2019\u02BC`]/g;

/**
 * NFC, lowercase, trim, drop apostrophes, turn other punctuation into
 * spaces, drop a leading "a", "an" or "the" and collapse inner whitespace.
 * "  The Giraffe!  " -> "giraffe"; "don't" -> "dont".
 */
export function normalizeAnswer(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(APOSTROPHES, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:an?|the)\s+/, "")
    .trim();
}

/** An Italian article elided onto the word: "l'elefante", "un'ape". Read before apostrophes go. */
const ELIDED_ARTICLE = /^\s*(?:l|un)['\u2018\u2019\u02BC`]\s*/iu;
/** An Italian article standing on its own in front of the word. */
const ITALIAN_ARTICLE = /^(?:il|lo|la|i|gli|le|un|uno|una)\s+/u;
const LATIN_ACCENTS = /[\u0300-\u036F]/g;

/**
 * The word without its Italian article and accents: phones make "perche" and "perché", or
 * "elefante" and "l'elefante", the same answer to the person typing.
 */
function italianForm(text: string): string {
  return normalizeAnswer(text.replace(ELIDED_ARTICLE, ""))
    .replace(ITALIAN_ARTICLE, "")
    .normalize("NFD")
    .replace(LATIN_ACCENTS, "");
}

/**
 * The one answer comparison: equal once normalized, or equal but for Italian articles
 * and accents.
 */
export function answersMatch(a: string, b: string): boolean {
  const left = normalizeAnswer(a);
  const right = normalizeAnswer(b);
  if (left === right) return true;
  const italian = italianForm(a);
  return italian !== "" && italian === italianForm(b);
}
