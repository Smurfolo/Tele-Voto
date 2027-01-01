// What the TV shows, at phone size: only for a room with no shared screen.
import { Card, DoodleView, FxIn, lineWidthFor, Marker, playerName, Stamp, type ServerClock } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import type { InventionView, PitchHostView } from "../state";
import { coinsOf, creditsOf, nameOf, verdictOf } from "./common";

const DRAWING = 320;
const DRAWING_MIN = 150;
const ROW_DRAWING = 76;

interface DrawingProps {
  invention: InventionView;
  clock: ServerClock;
  /** Height the rest of the screen needs: the drawing gives way, so the button stays in view. */
  reserve: number;
}

function Drawing({ invention, clock, reserve }: DrawingProps) {
  const { t } = useLocale();
  return (
    <Card
      variant="M"
      tilt={-0.6}
      style={{ alignSelf: "center", flexShrink: 0, boxSizing: "border-box", maxWidth: "100%", padding: 4, width: `min(100%, clamp(${DRAWING_MIN}px, 100dvh - ${reserve}px, ${DRAWING}px))` }}
    >
      <DoodleView doodle={invention.doodle} size={DRAWING} lineWidth={lineWidthFor(DRAWING)} label={nameOf(t, invention)} clock={clock} style={{ display: "block" }} />
    </Card>
  );
}

export interface StagePitchProps extends DrawingProps {
  presenterId: PlayerId | null;
  players: readonly PlayerSummary[];
  /** This phone is the one selling: it knows. */
  isPresenter: boolean;
}

/** The invention being sold: its drawing, its name, the problem and who is selling it. */
export function StagePitch({ invention, clock, reserve, presenterId, players, isPresenter }: StagePitchProps) {
  const { t } = useLocale();
  const seller = presenterId === null ? t.pitchNight.noPresenter : format(t.pitchNight.presents, { name: playerName(players, presenterId, t.common.someone) });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", overflowWrap: "anywhere" }}>
      <Drawing invention={invention} clock={clock} reserve={reserve} />
      <Marker size={28} level={isPresenter ? 2 : 1} style={{ lineHeight: 1.15 }}>{nameOf(t, invention)}</Marker>
      <div style={{ fontSize: 17, lineHeight: 1.3 }}>{invention.problem}</div>
      {isPresenter ? null : <div style={{ fontSize: 19, fontWeight: 700 }}>{seller}</div>}
    </div>
  );
}

interface PlaceProps {
  invention: InventionView;
  players: readonly PlayerSummary[];
  clock: ServerClock;
}

function Winner({ invention, players, clock }: PlaceProps) {
  const { t } = useLocale();
  return (
    <Card background="var(--opg-highlight-soft)" style={{ padding: "14px 14px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", overflowWrap: "anywhere" }}>
      <DoodleView doodle={invention.doodle} size={200} lineWidth={lineWidthFor(200)} label={nameOf(t, invention)} clock={clock} />
      <Marker size={26} level={2} style={{ lineHeight: 1.15 }}>{nameOf(t, invention)}</Marker>
      <div style={{ fontSize: 22, fontWeight: 700, color: "var(--opg-marker-text)" }}>{coinsOf(t, invention)}</div>
      <div style={{ fontSize: 16, fontWeight: 700 }}>{creditsOf(t, invention, players)}</div>
    </Card>
  );
}

function Row({ invention, players, clock }: PlaceProps) {
  const { t } = useLocale();
  return (
    <Card variant="M" style={{ padding: "8px 12px 8px 8px", display: "flex", alignItems: "center", gap: 10 }}>
      <DoodleView doodle={invention.doodle} size={ROW_DRAWING} label={nameOf(t, invention)} clock={clock} style={{ flex: "none" }} />
      <div style={{ flex: "1 1 0", minWidth: 0, fontSize: 16, lineHeight: 1.25, overflowWrap: "anywhere" }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{nameOf(t, invention)}</div>
        <div style={{ fontWeight: 700, color: "var(--opg-marker-text)" }}>{coinsOf(t, invention)}</div>
        <div style={{ color: "var(--opg-ink-secondary)" }}>{creditsOf(t, invention, players)}</div>
      </div>
    </Card>
  );
}

export interface StageResultProps extends Pick<PlaceProps, "players" | "clock"> {
  stage: PitchHostView;
  isWinnerOut: boolean;
  live: boolean;
}

/** Every invention with its coins; the best funded joins them, on top, once the winner is out. */
export function StageResult({ stage, players, clock, isWinnerOut, live }: StageResultProps) {
  const { t } = useLocale();
  const [best, ...rest] = stage.inventions;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {best !== undefined && isWinnerOut ? (
        <FxIn live={live} preset="pop">
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <Stamp size={24} tilt={-2}>{verdictOf(t, stage.inventions)}</Stamp>
            <Winner invention={best} players={players} clock={clock} />
          </div>
        </FxIn>
      ) : null}
      {rest.map((invention) => (
        <Row key={invention.slot} invention={invention} players={players} clock={clock} />
      ))}
    </div>
  );
}
