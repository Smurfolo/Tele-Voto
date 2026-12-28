/** How each page language groups thousands: 1000 is "1,000" in English and "1.000" in Italian. */
function numberLocale(): string {
  // LocaleProvider keeps <html lang> in step with the language on screen. Tests of pure
  // timelines run with no document and read English.
  const page = "document" in globalThis ? document.documentElement.lang : "en";
  return page === "it" ? "it-IT" : "en-US";
}

/** A score with its thousands separated the way the language on screen writes them. */
export function formatNumber(value: number): string {
  // Italian leaves four digits ungrouped unless told otherwise.
  return value.toLocaleString(numberLocale(), { useGrouping: true });
}
