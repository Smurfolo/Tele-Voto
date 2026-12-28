const SCRIPT_TAG = /<script type="module"[^>]* src="\/([^"]+)"><\/script>/;
const STYLE_TAG = /<link rel="stylesheet"[^>]* href="\/([^"]+)">/;
/** Icons and manifest: asked for while the page is still arriving, they could cut it short. */
const SIDE_FILES = /\s*<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>/g;

function contentOf(files: ReadonlyMap<string, string>, tag: RegExp): string {
  const name = tag.exec(files.get("index.html") ?? "")?.[1] ?? "";
  const content = files.get(name);
  if (content === undefined) throw new Error(`The built page names no file for ${tag}`);
  return content;
}

/** The built `index.html` with its script and its style written into it. */
export function inlineIntoPage(files: ReadonlyMap<string, string>): string {
  // An inline script ends at the first `</script`, even inside a string.
  const script = contentOf(files, SCRIPT_TAG).replace(/<\/(script)/gi, "<\\/$1");
  const style = contentOf(files, STYLE_TAG);
  const page = files.get("index.html") ?? "";
  // Replacers as functions: `$` has a meaning in a replacement string.
  return page
    .replace(SIDE_FILES, "")
    .replace(SCRIPT_TAG, () => `<script type="module">${script}</script>`)
    .replace(STYLE_TAG, () => `<style>${style}</style>`);
}
