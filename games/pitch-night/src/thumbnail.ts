// A drawing cut down for a phone's list of inventions, where it is a few dozen pixels wide.
import type { Doodle, Stroke } from "@opg/sdk";

/** How far the pen has to travel, on the drawing's own grid, before a small picture shows it. */
const STEP = 18;

/** The same line through fewer points: small moves run together until they add up to a step. */
function thinned(points: readonly number[]): number[] {
  const kept = points.slice(0, 2);
  let dx = 0;
  let dy = 0;
  for (let at = 2; at + 1 < points.length; at += 2) {
    dx += points[at] ?? 0;
    dy += points[at + 1] ?? 0;
    const isLast = at + 3 >= points.length;
    if (!isLast && Math.hypot(dx, dy) < STEP) continue;
    kept.push(dx, dy);
    dx = 0;
    dy = 0;
  }
  return kept;
}

export function thumbnailOf(doodle: Doodle): Doodle {
  return { ...doodle, s: doodle.s.map((stroke): Stroke => ({ ...stroke, p: thinned(stroke.p) })) };
}
