// What the TV and the phones of Lifeboat both say.
import { useEffect, useState } from "react";
import { format, formatNumber, joinNamesAnd, type Dictionary } from "@opg/i18n";
import type { ServerClock } from "@opg/ui";
import type { Attempt, ChallengeType, LifeboatHostView } from "../state";

type Progress = Pick<LifeboatHostView, "isRace" | "questionNumber" | "questionCount" | "phase">;

export function progressOf(t: Dictionary, view: Progress): string {
  const copy = t.lifeboat;
  if (view.phase === "boat") return copy.boatTitle;
  return format(view.isRace ? copy.raceProgress : copy.seaProgress, { number: view.questionNumber, count: view.questionCount });
}

/** The four signals, told apart by outline first and colour second. */
export const SIGNALS = [
  { glyph: "▲", color: "#c73328", name: "triangle" },
  { glyph: "●", color: "#2563a8", name: "circle" },
  { glyph: "■", color: "#2e7d46", name: "square" },
  { glyph: "★", color: "#8a5a00", name: "star" },
] as const;

export function secondsText(ms: number): string {
  return formatNumber(Math.round(ms / 100) / 10);
}

export type SpotType = "ropes" | "crates";

/** Ropes have letters and crates have numbers, so nobody shouts the wrong one across the room. */
export function spotName(type: SpotType, spot: number): string {
  return type === "ropes" ? "ABCD".charAt(spot) : formatNumber(spot + 1);
}

function heldText(t: Dictionary, [ms = 0]: Attempt): string {
  return format(t.lifeboat.heldFor, { seconds: secondsText(ms) });
}

const ATTEMPT_TEXTS = {
  shoal: (t, [count = 0]) => format(t.lifeboat.fishCount, { count: formatNumber(count) }),
  signals: (_t, signals) => signals.map((signal) => SIGNALS[signal]?.glyph ?? "").join(" "),
  breath: heldText,
  steady: heldText,
  ropes: (t, spots) => joinNamesAnd(t.common, spots.map((spot) => format(t.lifeboat.ropeName, { name: spotName("ropes", spot) }))),
  crates: (t, spots) => joinNamesAnd(t.common, spots.map((spot) => format(t.lifeboat.crateName, { name: spotName("crates", spot) }))),
} satisfies Record<ChallengeType, (t: Dictionary, attempt: Attempt) => string>;

/** An attempt, or the target it was measured against, in words or in signals. */
export function attemptText(t: Dictionary, type: ChallengeType, attempt: Attempt): string {
  return ATTEMPT_TEXTS[type](t, attempt);
}

const TICK_MS = 100;

/** Ms since `startedAt`, refreshed ten times a second. */
export function useElapsed(clock: ServerClock, startedAt: number): number {
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [clock]);
  return now - startedAt;
}
