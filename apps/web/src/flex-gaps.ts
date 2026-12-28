// `gap` between flex items arrived with Chromium 84, and the 2020 and 2021 Samsung TVs run 69 and
// 76. The screens set it inline everywhere, so there this file watches the page and gives the items
// the margins the gap stands for. An item with a margin of its own keeps it.

const STYLE_RULES = `
[data-gap="row"] { margin-left: var(--opg-gap-before) }
[data-gap="column"] { margin-top: var(--opg-gap-before) }
[data-gap="wrap"] { margin: calc(var(--opg-gap-before) / 2) }
`;

type Direction = "row" | "column" | "wrap";

function directionOf(style: CSSStyleDeclaration): Direction {
  if (style.flexWrap === "wrap") return "wrap";
  return style.flexDirection.startsWith("column") ? "column" : "row";
}

function gapOf(style: CSSStyleDeclaration, direction: Direction): string {
  if (!style.display.endsWith("flex")) return "";
  return direction === "column" ? style.rowGap : style.columnGap;
}

type Item = HTMLElement | SVGElement;

function isItem(element: Element): element is Item {
  return element instanceof HTMLElement || element instanceof SVGElement;
}

function isOutOfFlow({ style }: Item): boolean {
  return style.position === "absolute" || style.position === "fixed";
}

function setGap(item: Item, direction: Direction, gap: string): void {
  if (gap === "") {
    if (item.dataset.gap !== undefined) delete item.dataset.gap;
    return;
  }
  if (item.dataset.gap !== direction) item.dataset.gap = direction;
  if (item.style.getPropertyValue("--opg-gap-before") !== gap) item.style.setProperty("--opg-gap-before", gap);
}

/** Spaces the items of one container; does nothing to those already right, so it can run again. */
export function spaceItems(container: HTMLElement): void {
  const direction = directionOf(container.style);
  const gap = gapOf(container.style, direction);
  let first = true;
  for (const item of Array.from(container.children).filter(isItem)) {
    const outOfFlow = isOutOfFlow(item);
    const needsGap = !outOfFlow && (direction === "wrap" || !first);
    setGap(item, direction, needsGap ? gap : "");
    if (!outOfFlow) first = false;
  }
}

function spaceAllIn(root: HTMLElement): void {
  spaceItems(root);
  for (const element of root.querySelectorAll<HTMLElement>("[style]")) spaceItems(element);
}

function spaceChanged(change: MutationRecord): void {
  if (!(change.target instanceof HTMLElement)) return;
  spaceItems(change.target);
  if (change.type === "attributes" && change.target.parentElement) spaceItems(change.target.parentElement);
  for (const added of change.addedNodes) if (added instanceof HTMLElement) spaceAllIn(added);
}

/** Whether this browser leaves the gap between flex items by itself. Needs a page that lays out. */
export function hasFlexGap(): boolean {
  const probe = document.createElement("div");
  probe.style.cssText = "display:flex;flex-direction:column;row-gap:1px;position:absolute";
  probe.append(document.createElement("div"), document.createElement("div"));
  document.body.append(probe);
  const height = probe.scrollHeight;
  probe.remove();
  return height === 1;
}

/** Keeps every flex container under `root` spaced from now on. */
export function spaceFlexItems(root: HTMLElement): MutationObserver {
  const sheet = document.createElement("style");
  sheet.textContent = STYLE_RULES;
  document.head.append(sheet);
  spaceAllIn(root);
  const observer = new MutationObserver((changes) => changes.forEach(spaceChanged));
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  return observer;
}
