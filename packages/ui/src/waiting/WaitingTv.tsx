// The TV while everyone is busy on their phone: what to do, the time left and who is done.
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { format, useLocale } from "@opg/i18n";
import { Avatar } from "../Avatar";
import { useCue, useMusic } from "../audio/SoundProvider";
import { playerAvatar, playerName } from "../duel/people";
import { useArrivals } from "../fx/useArrivals";
import type { ServerClock } from "../game-ui";
import { Icon } from "../Icon";
import { Card, Marker, Tape } from "../primitives";
import { Timer } from "../Timer";

export interface WaitingTvProps {
  title: string;
  detail: string;
  /** Who the phase waits for, and which of them are done. */
  playerIds: readonly PlayerId[];
  doneIds: readonly PlayerId[];
  players: PlayerSummary[];
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
}

const TILE: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "20px 12px", height: "100%", boxSizing: "border-box" };

function PlayerTile({ id, isDone, players }: { id: PlayerId; isDone: boolean; players: PlayerSummary[] }) {
  const { t } = useLocale();
  const name = playerName(players, id, t.common.someone);
  return (
    <Card variant="M" style={{ ...TILE, border: isDone ? "4px solid var(--opg-ink)" : "4px dashed var(--opg-muted)" }}>
      <Avatar id={playerAvatar(players, id)} size={96} alt={format(t.kit.playerAvatarAlt, { name })} />
      <div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.1, textAlign: "center", overflowWrap: "anywhere" }}>{name}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 28, fontWeight: 700, color: isDone ? undefined : "var(--opg-ink-secondary)" }}>
        <Icon name={isDone ? "check" : "pencil"} size={28} color={isDone ? "var(--opg-marker)" : "var(--opg-muted)"} />
        {isDone ? t.duel.ready : t.duel.busy}
      </div>
    </Card>
  );
}

export function WaitingTv(props: WaitingTvProps) {
  const { title, detail, playerIds, doneIds, players, deadline, timerStartedAt, clock } = props;
  const play = useCue();
  const arrived = useArrivals(doneIds).length;
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  });
  useEffect(() => {
    if (arrived > 0) playRef.current("pop");
  }, [arrived]);
  useMusic("tension");
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 52 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 64 }}>
        <Card tilt={-0.6} style={{ flex: "1 1 0", minWidth: 0, padding: "44px 48px 38px" }}>
          <Tape left={72} top={-28} width={240} height={54} />
          <Marker size={64} level={1} style={{ lineHeight: 1.2 }}>{title}</Marker>
          <div style={{ marginTop: 12, fontSize: 36, lineHeight: 1.3 }}>{detail}</div>
        </Card>
        <Timer deadline={deadline} clock={clock} size={170} startedAt={timerStartedAt} ticks />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 24 }}>
        {playerIds.map((id) => (
          <PlayerTile key={id} id={id} isDone={doneIds.includes(id)} players={players} />
        ))}
      </div>
    </div>
  );
}
