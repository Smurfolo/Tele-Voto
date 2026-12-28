// The TV during a question and its reveal: four options, who picked which, and where that puts them.
import { useEffect } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Avatar, Card, Icon, Marker, playerAvatar, playerName, Timer, useCue, type CueId } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { LifeboatHostView } from "../state";
import { Crew } from "./Crew";
import type { HostProps } from "./Host";
import { Race } from "./Race";
import { Captain, Ship, useSinkingMusic } from "./Ship";

const LONG_PROMPT = 80;
const LONG_OPTION = 24;

function Pickers({ ids, players }: { ids: PlayerId[]; players: PlayerSummary[] }) {
  const { t } = useLocale();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 4, maxWidth: 232 }}>
      {ids.map((id) => (
        <Avatar key={id} id={playerAvatar(players, id)} size={54} alt={format(t.kit.playerAvatarAlt, { name: playerName(players, id, t.common.someone) })} />
      ))}
    </div>
  );
}

/** What tells the right option from the wrong ones, once the answer is out. */
function optionLook({ correct }: LifeboatHostView, index: number) {
  const isRight = correct === index;
  const isWrong = correct !== null && !isRight;
  return { isRight, background: isRight ? "var(--opg-highlight)" : undefined, border: isWrong ? "4px dashed var(--opg-muted)" : "4px solid var(--opg-ink)" };
}

function Option({ view, index, players }: { view: LifeboatHostView; index: number; players: PlayerSummary[] }) {
  const text = view.options[index] ?? "";
  const { isRight, background, border } = optionLook(view, index);
  const { picks } = view;
  return (
    <Card
      variant={index % 2 === 0 ? "M" : "Malt"}
      background={background}
      style={{ minHeight: 132, padding: "8px 26px", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 20, border }}
    >
      <Marker size={48}>{"ABCD".charAt(index)}</Marker>
      <div style={{ flex: "1 1 0", minWidth: 0, fontSize: text.length > LONG_OPTION ? 34 : 42, fontWeight: 700, lineHeight: 1.15, overflowWrap: "anywhere" }}>{text}</div>
      {picks === null ? null : <Pickers ids={view.playerIds.filter((id) => picks[id] === index)} players={players} />}
      {isRight ? <Icon name="check" size={52} color="var(--opg-marker)" /> : null}
    </Card>
  );
}

/** Who got bitten is on the captain's lips, so it gets the sharper sound. */
function revealCue({ bites, fallen }: LifeboatHostView): CueId {
  if (bites.length > 0) return "buzzer";
  return fallen.length > 0 ? "boing" : "slam";
}

export function HostQuestion({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const play = useCue();
  const isRevealed = view.correct !== null;
  const cue = revealCue(view);
  useSinkingMusic(view);
  useEffect(() => {
    if (isRevealed) play(cue);
  }, [isRevealed, cue, play]);
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <Ship view={view} />
        <Card tilt={-0.4} style={{ flex: "1 1 0", minWidth: 0, padding: "26px 40px" }}>
          <div style={{ fontSize: view.prompt.length > LONG_PROMPT ? 42 : 52, fontWeight: 700, lineHeight: 1.2 }}>{view.prompt}</div>
        </Card>
        {isRevealed ? null : <Timer deadline={deadline} clock={clock} size={150} startedAt={timerStartedAt} ticks />}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 20 }}>
        {view.options.map((option, index) => <Option key={option} view={view} index={index} players={room.players} />)}
      </div>
      <div style={{ minHeight: 72, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 40, fontSize: 30, fontWeight: 700 }}>
        <Captain view={view} room={room} />
        {view.source === null ? null : <span style={{ color: "var(--opg-ink-secondary)", flex: "none", maxWidth: 560 }}>{format(t.lifeboat.source, { title: view.source })}</span>}
      </div>
      {view.isRace ? <Race view={view} players={room.players} /> : <Crew view={view} players={room.players} />}
    </div>
  );
}
