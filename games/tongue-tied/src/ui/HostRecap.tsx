// The TV once a turn is over: every word of it, by how it went, and what each team earned.
import { useEffect, useRef } from "react";
import { Icon, Marker, playerName, useCue } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { outcomeSchema, type Outcome, type PlayedCard } from "../state";
import { OUTCOME_COLORS, OUTCOME_ICONS } from "./common";
import type { HostProps } from "./Host";
import { TeamPanel } from "./TeamPanel";

function WordsRow({ outcome, cards }: { outcome: Outcome; cards: readonly PlayedCard[] }) {
  const { t } = useLocale();
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 24 }}>
      <div style={{ width: 300, flexShrink: 0, minHeight: 50, display: "flex", alignItems: "center", gap: 14, fontSize: 32, fontWeight: 700 }}>
        <Icon name={OUTCOME_ICONS[outcome]} size={40} color={OUTCOME_COLORS[outcome]} />
        {t.tongueTied.outcomes[outcome]}
      </div>
      <ul style={{ flex: "1 1 0", minWidth: 0, margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", gap: "8px 12px" }}>
        {cards.map(({ word }) => (
          <li key={word} style={{ padding: "4px 14px", background: "var(--opg-card)", border: "3px solid var(--opg-ink)", borderRadius: "var(--opg-radius-button)", fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>
            {word}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HostRecap({ view, room }: HostProps) {
  const { t } = useLocale();
  const play = useCue();
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current("slam");
  }, []);
  const { played, teams, gained, speakerId } = view;
  const rows = outcomeSchema.options
    .map((outcome) => ({ outcome, cards: played.filter((card) => card.outcome === outcome) }))
    .filter(({ cards }) => cards.length > 0);
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <Marker size={60} level={1}>{format(t.tongueTied.turnOver, { name: playerName(room.players, speakerId, t.common.someone) })}</Marker>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {rows.length === 0 ? <div style={{ fontSize: 38, fontWeight: 700 }}>{t.tongueTied.nothingPlayed}</div> : rows.map((row) => <WordsRow key={row.outcome} {...row} />)}
      </div>
      <div style={{ display: "flex", gap: 40, alignItems: "stretch" }}>
        <TeamPanel team={0} view={teams[0]} players={room.players} gained={gained?.[0]} />
        <TeamPanel team={1} view={teams[1]} players={room.players} gained={gained?.[1]} />
      </div>
    </div>
  );
}
