// What the TV and the phones both say about where the game is.
import { format, type Dictionary } from "@opg/i18n";
import type { PitchPhase } from "../state";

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
