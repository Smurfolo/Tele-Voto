// Locale primitives: which locales exist, their writing direction, and the
// plural-category rule each one uses. No UI or dictionary content lives here.

export const LOCALES = ["en", "it"] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * The languages a player is offered. This build is Italian only: English stays in
 * `LOCALES` because the source copy and the test suites use it, and `?lang=en` still
 * previews it, but no screen leads there.
 */
export const OFFERED_LOCALES: readonly Locale[] = ["it"];

/**
 * Each locale's name written in that locale. A picker labelled "Italian" is
 * no use to someone who only reads Italian, so a language never names itself in another
 * language. Not in the dictionaries: these read the same whatever the current locale is.
 */
export const LOCALE_NAMES = {
  en: "English",
  it: "Italiano",
} satisfies Record<Locale, string>;

export type Direction = "ltr" | "rtl";

export const LOCALE_DIRECTION = {
  en: "ltr",
  it: "ltr",
} satisfies Record<Locale, Direction>;

export function directionFor(locale: Locale): Direction {
  return LOCALE_DIRECTION[locale];
}

/** CLDR-style plural categories, simplified to the ones English and Italian actually use here. */
export type PluralCategory = "one" | "other";

export function pluralCategory(_locale: Locale, count: number): PluralCategory {
  const n = Math.abs(count);
  if (n === 1) return "one";
  return "other";
}

export type PluralForms = { one: string; other: string; two?: string };

export function pickPlural(locale: Locale, count: number, forms: PluralForms): string {
  return forms[pluralCategory(locale, count)];
}

/**
 * Picks a plural form from the count alone, for call sites that hold a `Dictionary` and no
 * `Locale`. Correct for every locale this app ships.
 */
export function pickPluralByCount(count: number, forms: PluralForms): string {
  const n = Math.abs(count);
  if (n === 2 && forms.two !== undefined) return forms.two;
  if (n === 1) return forms.one;
  return forms.other;
}
