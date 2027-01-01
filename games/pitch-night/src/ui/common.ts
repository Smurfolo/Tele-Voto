// What the TV and the phones both say about where the game is.
import { format, pickPluralByCount, type Dictionary } from "@opg/i18n";
import type { PlayerSummary } from "@opg/protocol";
import { playerName, type Beat } from "@opg/ui";
import type { InventionView, PitchPhase } from "../state";

/** The result on every screen: the field first, then the winner. */
export const RESULT_BEATS: readonly Beat[] = [
  { id: "field", atMs: 0 },
  { id: "winner", atMs: 3000 },
];

export function coinsOf(t: Dictionary, invention: InventionView): string {
  const count = invention.funding?.tokens ?? 0;
  return format(pickPluralByCount(count, t.pitchNight.tokens), { count });
}

/** Who invented it and who sold it, as far as the room knows. */
export function creditsOf(t: Dictionary, { inventorId, presenterId }: InventionView, players: readonly PlayerSummary[]): string {
  const lines = [
    inventorId === null ? null : format(t.pitchNight.inventedBy, { name: playerName(players, inventorId, t.common.someone) }),
    presenterId === null ? null : format(t.pitchNight.soldBy, { name: playerName(players, presenterId, t.common.someone) }),
  ];
  return lines.filter((line) => line !== null).join(" · ");
}

export function nameOf(t: Dictionary, { name }: InventionView): string {
  return name === "" ? t.pitchNight.unnamed : name;
}

/** Several can share the most coins; with none invested there is no winner at all. */
export function verdictOf(t: Dictionary, inventions: readonly InventionView[]): string {
  const top = inventions[0]?.funding?.tokens ?? 0;
  if (top === 0) return t.pitchNight.nobodyInvested;
  const best = inventions.filter(({ funding }) => funding?.tokens === top);
  return best.length > 1 ? t.pitchNight.winners : t.pitchNight.winner;
}

export function progressOf(t: Dictionary, view: { phase: PitchPhase; pitchNumber: number; pitchCount: number }): string {
  const copy = t.pitchNight;
  const lines = {
    problem: copy.progressProblem,
    draw: copy.progressDraw,
    pitch: format(copy.progressPitch, { number: view.pitchNumber, count: view.pitchCount }),
    invest: copy.progressInvest,
    result: copy.progressResult,
  } satisfies Record<PitchPhase, string>;
  return lines[view.phase];
}
