// The words for the awards every duelling game gives. Null for an id none of them knows.
import type { Dictionary } from "./dictionary";
import { format } from "./format";

export function duelAwardCopy({ id, value }: { id: string; value: number }, t: Dictionary): { title: string; detail: string } | null {
  const copy = t.duel.awards;
  switch (id) {
    case "sweeper":
      return { title: copy.sweeper, detail: format(copy.sweeperDetail, { count: value }) };
    case "crowd-pleaser":
      return { title: copy.crowdPleaser, detail: format(copy.crowdPleaserDetail, { count: value }) };
    case "good-eye":
      return { title: copy.goodEye, detail: format(copy.goodEyeDetail, { count: value }) };
    default:
      return null;
  }
}
