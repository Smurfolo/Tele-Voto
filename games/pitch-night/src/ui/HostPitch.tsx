// One invention on stage: the problem, the drawing as big as it goes, its name and who sells it.
import { Avatar, Card, DoodleView, lineWidthFor, Marker, playerAvatar, playerName, Tape, Timer } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { HostProps } from "./Host";

const DRAWING = 640;
const SHEET_PADDING = 28;
/** The sheet's whole width, border included: a drawing only takes the room its sheet has. */
const SHEET = DRAWING + 2 * SHEET_PADDING + 8;

function Presenter({ id, players }: { id: string | null; players: HostProps["room"]["players"] }) {
  const { t } = useLocale();
  const name = id === null ? "" : playerName(players, id, t.common.someone);
  return (
    <>
      {id === null ? null : <Avatar id={playerAvatar(players, id)} size={112} alt={format(t.kit.playerAvatarAlt, { name })} />}
      <div style={{ flex: "1 1 0", minWidth: 0, fontSize: 42, fontWeight: 700, overflowWrap: "anywhere" }}>
        {id === null ? t.pitchNight.noPresenter : format(t.pitchNight.presents, { name })}
      </div>
    </>
  );
}

export function HostPitch({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const [invention] = view.inventions;
  if (invention === undefined) return null;
  const name = invention.name === "" ? copy.unnamed : invention.name;
  return (
    <div style={{ flexGrow: 1, display: "flex", alignItems: "center", gap: 72 }}>
      <Card tilt={-0.6} style={{ flexShrink: 0, boxSizing: "border-box", width: SHEET, padding: SHEET_PADDING }}>
        <Tape left={232} top={-28} width={240} height={54} />
        <DoodleView doodle={invention.doodle} size={DRAWING} lineWidth={lineWidthFor(DRAWING)} label={name} clock={clock} />
      </Card>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 40 }}>
        <div>
          <div style={{ fontSize: 30, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{copy.theProblem}</div>
          <div style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.25, overflowWrap: "anywhere" }}>{invention.problem}</div>
        </div>
        <Marker size={name.length > 16 ? 66 : 84} level={1} style={{ lineHeight: 1.1, overflowWrap: "anywhere" }}>
          {name}
        </Marker>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <Presenter id={view.presenterId} players={room.players} />
          <Timer deadline={deadline} clock={clock} size={170} startedAt={timerStartedAt} ticks />
        </div>
      </div>
    </div>
  );
}
