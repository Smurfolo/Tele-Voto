// One team on the TV: its name, its score and everyone in it.
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Avatar, Card, formatPoints, FxIn, Icon, Marker, playerAvatar, playerName } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { TeamIndex, TeamView } from "../state";
import { TEAM_LOOKS, teamName } from "./common";

interface MemberProps {
  id: PlayerId;
  players: readonly PlayerSummary[];
  isSpeaker: boolean;
  size: number;
}

function Member({ id, players, isSpeaker, size }: MemberProps) {
  const { t } = useLocale();
  const name = playerName(players, id, t.common.someone);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minWidth: 0 }}>
      <div style={{ padding: 6, borderRadius: "50%", border: isSpeaker ? "6px solid var(--opg-marker)" : "6px solid transparent" }}>
        <Avatar id={playerAvatar(players, id)} size={size} alt={format(t.kit.playerAvatarAlt, { name })} />
      </div>
      <div style={{ maxWidth: "100%", fontSize: 28, fontWeight: 700, lineHeight: 1.1, textAlign: "center", overflowWrap: "anywhere" }}>{name}</div>
    </div>
  );
}

export interface TeamPanelProps {
  team: TeamIndex;
  view: TeamView;
  players: readonly PlayerSummary[];
  /** Ringed in red among the others: whoever speaks this turn. */
  speakerId?: PlayerId;
  /** What the turn that just ended paid this team. The faces make room for that turn's words. */
  gained?: number;
}

export function TeamPanel({ team, view, players, speakerId, gained }: TeamPanelProps) {
  const { t } = useLocale();
  const { icon, background } = TEAM_LOOKS[team];
  return (
    <Card variant={team === 0 ? "M" : "Malt"} background={background} style={{ flex: "1 1 0", minWidth: 0, padding: "22px 30px", display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <Icon name={icon} size={58} fill="var(--opg-card)" />
        <Marker size={46} level={2} style={{ flexGrow: 1 }}>{teamName(t, team)}</Marker>
        {gained === undefined || gained === 0 ? null : (
          <FxIn live preset="pop">
            <div style={{ fontSize: 40, fontWeight: 700, color: "var(--opg-marker-text)" }}>{format(t.duel.points, { points: formatPoints(gained) })}</div>
          </FxIn>
        )}
        <div style={{ fontSize: 56, fontWeight: 700 }}>{formatPoints(view.score)}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12 }}>
        {view.playerIds.map((id) => (
          <Member key={id} id={id} players={players} isSpeaker={id === speakerId} size={gained === undefined ? 96 : 64} />
        ))}
      </div>
    </Card>
  );
}
