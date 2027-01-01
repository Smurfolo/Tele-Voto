// What the TV would say, on a phone: only in a room with no shared screen.
import { useEffect, useRef } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Avatar, Card, formatPoints, Icon, Marker, playerAvatar, playerName, useBuzz } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { countOf } from "../cards";
import type { Outcome, TeamIndex, TongueHostView } from "../state";
import { byOutcome, OUTCOME_COLORS, OUTCOME_ICONS, TEAM_LOOKS, teamName } from "./common";

interface StageProps {
  stage: TongueHostView;
  players: readonly PlayerSummary[];
}

/** Phones are silent, so a forbidden word and the end of a turn are felt instead. */
export function useStageBuzz(stage: TongueHostView | null): void {
  const buzz = useBuzz();
  const slips = stage === null ? 0 : countOf(stage.played, "slip");
  const isOver = stage?.phase === "recap";
  const last = useRef({ slips, isOver });
  useEffect(() => {
    if (slips > last.current.slips) buzz("caught");
    if (isOver && !last.current.isOver) buzz("good");
    last.current = { slips, isOver };
  }, [buzz, slips, isOver]);
}

function Members({ playerIds, players }: Pick<StageProps, "players"> & { playerIds: readonly PlayerId[] }) {
  const { t } = useLocale();
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4, fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>
      {playerIds.map((id) => (
        <li key={id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Avatar id={playerAvatar(players, id)} size={28} alt="" />
          <div style={{ minWidth: 0 }}>{playerName(players, id, t.common.someone)}</div>
        </li>
      ))}
    </ul>
  );
}

function Team({ team, stage, players }: StageProps & { team: TeamIndex }) {
  const { t } = useLocale();
  const { icon, background } = TEAM_LOOKS[team];
  const { playerIds, score } = stage.teams[team];
  const gained = stage.gained?.[team] ?? 0;
  return (
    <Card variant={team === 0 ? "M" : "Malt"} background={background} style={{ flex: "1 1 0", minWidth: 0, padding: "10px 9px", display: "flex", flexDirection: "column", gap: 8, overflowWrap: "anywhere" }}>
      <Marker size={16}>{teamName(t, team)}</Marker>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 8px", fontWeight: 700 }}>
        <Icon name={icon} size={24} fill="var(--opg-card)" />
        <div style={{ fontSize: 24 }}>{formatPoints(score)}</div>
        {gained === 0 ? null : <div style={{ fontSize: 19, fontWeight: 700, color: "var(--opg-marker-text)" }}>{format(t.duel.points, { points: formatPoints(gained) })}</div>}
      </div>
      {stage.gained === null ? <Members playerIds={playerIds} players={players} /> : null}
    </Card>
  );
}

/** Who is with whom and what each team has; once a turn is over, only what it was worth. */
export function StageTeams(props: StageProps) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      <Team team={0} {...props} />
      <Team team={1} {...props} />
    </div>
  );
}

const TALLIED = ["guessed", "slip"] satisfies Outcome[];

/** How the turn is going, in one line: whoever speaks or listens needs the room for the card. */
export function StageTally({ stage }: Pick<StageProps, "stage">) {
  const { t } = useLocale();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "2px 18px", marginBlock: -6, fontSize: 17, fontWeight: 700 }}>
      {TALLIED.map((outcome) => (
        <div key={outcome} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Icon name={OUTCOME_ICONS[outcome]} size={20} color={OUTCOME_COLORS[outcome]} />
          {format(t.tongueTied.tally, { outcome: t.tongueTied.outcomes[outcome], count: countOf(stage.played, outcome) })}
        </div>
      ))}
    </div>
  );
}

/** The word that just left the table, for the team that was guessing it. */
export function StageLastWord({ stage }: Pick<StageProps, "stage">) {
  const { t } = useLocale();
  const last = stage.played.at(-1);
  if (last === undefined) return null;
  return (
    <div style={{ fontSize: 18 }}>
      {t.tongueTied.lastWord}
      <div style={{ marginTop: 4, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 22, fontWeight: 700 }}>
        {last.word}
        <Icon name={OUTCOME_ICONS[last.outcome]} size={26} color={OUTCOME_COLORS[last.outcome]} title={t.tongueTied.outcomes[last.outcome]} />
      </div>
    </div>
  );
}

/** Every word of the turn, by how it went. */
export function StageWords({ stage }: Pick<StageProps, "stage">) {
  const { t } = useLocale();
  const rows = byOutcome(stage.played);
  if (rows.length === 0) return null;
  return (
    <Card variant="M" style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
      {rows.map(({ outcome, cards }) => (
        <div key={outcome}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 17, fontWeight: 700 }}>
            <Icon name={OUTCOME_ICONS[outcome]} size={22} color={OUTCOME_COLORS[outcome]} />
            {t.tongueTied.outcomes[outcome]}
          </div>
          <ul style={{ margin: "4px 0 0", padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: 6, fontSize: 17, lineHeight: 1.25, overflowWrap: "anywhere" }}>
            {cards.map(({ word }, at) => (
              <li key={`${String(at)}:${word}`} style={{ minWidth: 0, padding: "2px 10px", border: "2px solid var(--opg-ink)", borderRadius: "var(--opg-radius-button)" }}>{word}</li>
            ))}
          </ul>
        </div>
      ))}
    </Card>
  );
}
