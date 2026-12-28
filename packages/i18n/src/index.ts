export {
  LOCALES,
  OFFERED_LOCALES,
  LOCALE_DIRECTION,
  LOCALE_NAMES,
  directionFor,
  pluralCategory,
  pickPlural,
  pickPluralByCount,
} from "./locale";
export type { Locale, Direction, PluralCategory, PluralForms } from "./locale";
export { format } from "./format";
export { formatNumber } from "./number";
export { placeFor } from "./place";
export { duelAwardCopy } from "./duel-awards";
export { gameBlurb, gameLandingBlurb, gameName, gameRules } from "./game-copy";
export type { GameRules } from "./game-copy";
export type { FormatParams } from "./format";
export { en } from "./dictionary";
export type { Dictionary } from "./dictionary";
export { it } from "./it";
export { DICTIONARIES, dictionaryFor } from "./dictionaries";
export { joinNamesAnd, joinNamesOr } from "./join-names";
export { LocaleProvider, useLocale, initialLocale } from "./LocaleProvider";
export type { LocaleValue } from "./LocaleProvider";
