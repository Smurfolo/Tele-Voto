// Real or Nah's stage on a phone, for a room with no TV: who is still at it, each lie as it is
// read out, newest on top, and the standings at the end.
import type { PlayerId, PlayerRoomView } from "@opg/protocol";
import { Avatar, Card, formatPoints, Marker, type ServerClock } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { RonHostView, RonReveal } from "../types";
import { avatarOf, nameOf } from "./common";
import { standingsOrder } from "./Standings";
import { RevealColumn } from "./Watch";

interface StandingsProps {
  stage: RonHostView;
  room: PlayerRoomView;
}

function StandingsRow({ id, stage, room }: StandingsProps & { id: PlayerId }) {
  const { t } = useLocale();
  const isMe = id === room.you;
  return (
    <li style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px", padding: "4px 8px", borderRadius: 10, border: isMe ? "3px solid var(--opg-ink)" : "3px solid transparent" }}>
      <Avatar id={avatarOf(room.players, id)} size={30} alt="" />
      <div style={{ flex: "1 1 90px", minWidth: 0, fontSize: 17, fontWeight: 700, overflowWrap: "anywhere" }}>{nameOf(room.players, id, t.common.someone)}</div>
      <div style={{ fontSize: 16, color: "var(--opg-marker-text)", fontWeight: 700 }}>{format(t.duel.points, { points: formatPoints(stage.pointsThisFact?.[id] ?? 0) })}</div>
      <div style={{ minWidth: 52, textAlign: "end", fontSize: 18, fontWeight: 700 }}>{formatPoints(stage.totals[id] ?? 0)}</div>
    </li>
  );
}

/** Everyone's total and what this fact added to it, the leader first. */
function StageStandings({ stage, room }: StandingsProps) {
  const { t } = useLocale();
  return (
    <Card style={{ padding: "12px 10px" }}>
      <Marker size={24} level={2} style={{ textAlign: "center" }}>{t.realOrNah.standingsLabel}</Marker>
      <ol style={{ margin: "6px 0 0", padding: 0, listStyle: "none" }}>
        {standingsOrder(stage.playerIds, stage.totals, stage.pointsThisFact ?? {}, true).map((id) => (
          <StandingsRow key={id} id={id} stage={stage} room={room} />
        ))}
      </ol>
    </Card>
  );
}

export interface StageRevealProps extends StandingsProps {
  reveal: RonReveal;
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
  isStandingsOut: boolean;
  /** This player's own news is above it, and is the screen's heading. */
  hasNews: boolean;
}

export function StageReveal({ stage, isStandingsOut, hasNews, ...rest }: StageRevealProps) {
  return (
    <>
      {isStandingsOut ? <StageStandings stage={stage} room={rest.room} /> : null}
      <RevealColumn {...rest} view={stage} staged={{ level: hasNews ? 2 : 1 }} />
    </>
  );
}
