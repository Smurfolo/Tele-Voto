// What the TV and the phones share: how each team looks, and how each card left the table.
import { format, type Dictionary } from "@opg/i18n";
import type { IconName } from "@opg/ui";
import type { Outcome, TeamIndex, TongueHostView } from "../state";

interface TeamLook {
  icon: IconName;
  background: string;
}

/** A team is a name and a drawing as well as a colour. */
export const TEAM_LOOKS: readonly [TeamLook, TeamLook] = [
  { icon: "bolt", background: "#FFE3C2" },
  { icon: "point", background: "#D9E8FF" },
];

export const OUTCOME_ICONS = { guessed: "check", slip: "hush", pass: "arrow-right", bell: "clock" } satisfies Record<Outcome, IconName>;

export const OUTCOME_COLORS = {
  guessed: "var(--opg-done)",
  slip: "var(--opg-marker)",
  pass: "var(--opg-ink-secondary)",
  bell: "var(--opg-ink-secondary)",
} satisfies Record<Outcome, string>;

export function teamName(t: Dictionary, team: TeamIndex): string {
  return team === 0 ? t.tongueTied.teams.first : t.tongueTied.teams.second;
}

export function turnOf(t: Dictionary, view: Pick<TongueHostView, "turnNumber" | "turnCount">): string {
  return format(t.tongueTied.turnOf, { number: view.turnNumber, count: view.turnCount });
}
