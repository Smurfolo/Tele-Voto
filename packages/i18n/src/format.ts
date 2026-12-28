// Tiny `{name}` interpolation. No ICU, no plural syntax embedded in strings —
// pluralization is handled separately by pickPluralByCount so each form stays a
// plain, readable string in the dictionary.

export type FormatParams = Record<string, string | number>;

const PLACEHOLDER = /\{(\w+)\}/g;

export function format(template: string, params?: FormatParams): string {
  if (!params) return template;
  return template.replace(PLACEHOLDER, (match, key: string) => {
    const raw = params[key];
    return raw === undefined ? match : String(raw);
  });
}
