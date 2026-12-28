import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { directionFor, LOCALES, type Direction, type Locale } from "./locale";
import { DICTIONARIES } from "./dictionaries";
import type { Dictionary } from "./dictionary";

export interface LocaleValue {
  locale: Locale;
  dir: Direction;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleValue | null>(null);

const STORAGE_KEY = "opg:locale";

function isLocale(value: string | null): value is Locale {
  return value !== null && LOCALES.some((locale) => locale === value);
}

/**
 * `?lang=en` wins (handy for previewing a locale without touching storage), then a saved
 * preference, then `fallback`: the app asks for Italian (see main.tsx), a test gets English.
 *
 * The browser's own language is deliberately NOT consulted: this build is offered in Italian only.
 *
 * Exported for direct testing of each branch — mounting a component to exercise it would
 * mean faking `window` itself.
 */
export function initialLocale(fallback: Locale = "en"): Locale {
  if (!("window" in globalThis)) return fallback;
  const fromQuery = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(fromQuery)) return fromQuery;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Storage can throw in private browsing; fall through.
  }
  return fallback;
}

interface LocaleProviderProps {
  children: ReactNode;
  /** The language shown when neither the address nor storage asks for one. */
  defaultLocale?: Locale;
  /**
   * The copy for each locale. The app always uses the shipped dictionaries; a test can hand in
   * its own, such as one that records which strings the screens under it read.
   */
  dictionaries?: Readonly<Record<Locale, Dictionary>>;
}

export function LocaleProvider({
  children,
  defaultLocale = "en",
  dictionaries = DICTIONARIES,
}: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale(defaultLocale));
  const dir = directionFor(locale);
  const t = dictionaries[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    // A screen reader announces the tab title first; it should be in the language on screen.
    document.title = t.common.documentTitle;
  }, [locale, dir, t]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore: the in-memory locale still updates.
    }
  }, []);

  const value = useMemo<LocaleValue>(
    () => ({ locale, dir, t, setLocale }),
    [locale, dir, t, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
  const value = useContext(LocaleContext);
  if (value === null) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return value;
}
