import { afterEach, describe, expect, it } from "vitest";
import { spaceFlexItems, spaceItems } from "./flex-gaps";

function box(css: string, ...children: HTMLElement[]): HTMLElement {
  const element = document.createElement("div");
  element.style.cssText = css;
  element.append(...children);
  return element;
}

const gapsOf = (container: HTMLElement) =>
  Array.from(container.children, (item) => (item instanceof HTMLElement ? item.dataset.gap ?? null : null));

afterEach(() => document.body.replaceChildren());

describe("spaceItems", () => {
  it("spaces every item of a row but the first", () => {
    const row = box("display: flex; row-gap: 8px; column-gap: 8px", box(""), box(""), box(""));
    spaceItems(row);
    expect(gapsOf(row)).toEqual([null, "row", "row"]);
    expect(row.innerHTML).toContain("--opg-gap-before: 8px");
  });

  it("does not count an item out of the flow, such as a strip of tape", () => {
    const column = box("display: flex; flex-direction: column; row-gap: 8px; column-gap: 8px", box("position: absolute"), box(""), box(""));
    spaceItems(column);
    expect(gapsOf(column)).toEqual([null, null, "column"]);
  });

  it("spaces a wrapping row on every side", () => {
    const wrap = box("display: flex; flex-wrap: wrap; row-gap: 8px; column-gap: 8px", box(""), box(""));
    spaceItems(wrap);
    expect(gapsOf(wrap)).toEqual(["wrap", "wrap"]);
  });

  it("leaves a grid alone, whose gap every browser knows", () => {
    const grid = box("display: grid; row-gap: 8px; column-gap: 8px", box(""), box(""));
    spaceItems(grid);
    expect(gapsOf(grid)).toEqual([null, null]);
  });

  it("takes the space back from an item that has become the first", () => {
    const row = box("display: flex; row-gap: 8px; column-gap: 8px", box(""), box(""));
    spaceItems(row);
    row.firstElementChild?.remove();
    spaceItems(row);
    expect(gapsOf(row)).toEqual([null]);
  });
});

describe("spaceFlexItems", () => {
  it("spaces what is on the page and what is added later", async () => {
    const already = box("display: flex; row-gap: 8px; column-gap: 8px", box(""), box(""));
    document.body.append(already);
    const observer = spaceFlexItems(document.body);
    const later = box("display: flex; row-gap: 8px; column-gap: 8px", box(""), box(""));
    document.body.append(box("", later));
    await Promise.resolve();
    observer.disconnect();
    expect([gapsOf(already), gapsOf(later)]).toEqual([[null, "row"], [null, "row"]]);
  });
});
