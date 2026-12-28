import { expect, it } from "vitest";
import { inlineIntoPage } from "./single-file";

const page = `<head><link rel="icon" href="/favicon.ico" sizes="48x48" /><link rel="manifest" href="/m" /><script type="module" crossorigin src="/assets/a.js"></script><link rel="stylesheet" crossorigin href="/assets/a.css"></head>`;

it("writes the script and the style into the page", () => {
  const files = new Map([["index.html", page], ["assets/a.js", `x("</script>$&")`], ["assets/a.css", "a{}"]]);
  expect(inlineIntoPage(files)).toBe(`<head><script type="module">x("<\\/script>$&")</script><style>a{}</style></head>`);
});

it("refuses a page whose files are missing", () => {
  expect(() => inlineIntoPage(new Map([["index.html", page]]))).toThrow("names no file");
});
