const KNOWS_MIN = globalThis.CSS?.supports?.("width", "min(1px, 1px)") ?? true;

/** A width of `px`, or all there is when there is less. The 2020 and 2021 Samsung TVs lack CSS min()
 * (Chromium 79) and would drop the whole declaration: they get the bare width, which fits a TV. */
export function atMostFull(px: number, knowsMin: boolean = KNOWS_MIN): string {
  return knowsMin ? `min(${px}px, 100%)` : `${px}px`;
}
