import type { Locale } from "./locale";
import { en } from "./en";
import { it } from "./it";
import type { Dictionary } from "./dictionary";

export const DICTIONARIES = { en, it } satisfies Record<Locale, Dictionary>;

export function dictionaryFor(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
