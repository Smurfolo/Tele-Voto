// The results: the best funded invention large, the rest in a list, and who was behind each.
import { useEffect } from "react";
import { anchorAt, Card, DoodleView, FxIn, lineWidthFor, Marker, reached, Stamp, useCue, useMoment } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { PlayerSummary } from "@opg/protocol";
import { RESULT_MS, type InventionView } from "../state";
import { coinsOf, creditsOf, nameOf, RESULT_BEATS, verdictOf } from "./common";
import type { HostProps } from "./Host";

const WINNER_DRAWING = 430;

/** Seven inventions fill the height; up to four leave their drawings room to be seen. */
function rowDrawing(rows: number): number {
  return rows > 4 ? 84 : 150;
}

function Row({ invention, size, players, clock }: { invention: InventionView; size: number; players: PlayerSummary[]; clock: HostProps["clock"] }) {
  const { t } = useLocale();
  return (
    <Card variant="M" style={{ padding: "4px 24px 4px 14px", display: "flex", alignItems: "center", gap: 20 }}>
      <DoodleView doodle={invention.doodle} size={size} label={nameOf(t, invention)} clock={clock} />
      <div style={{ flex: "1 1 0", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 20, fontSize: 32, fontWeight: 700, lineHeight: 1.15 }}>
          <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>{nameOf(t, invention)}</div>
          <div style={{ flexShrink: 0, color: "var(--opg-marker-text)" }}>{coinsOf(t, invention)}</div>
        </div>
        <div style={{ fontSize: 28, lineHeight: 1.2, color: "var(--opg-ink-secondary)" }}>{creditsOf(t, invention, players)}</div>
      </div>
    </Card>
  );
}

function Winner({ invention, players, clock }: { invention: InventionView; players: PlayerSummary[]; clock: HostProps["clock"] }) {
  const { t } = useLocale();
  return (
    <Card tilt={-0.6} background="var(--opg-highlight-soft)" style={{ padding: "24px 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
      <DoodleView doodle={invention.doodle} size={WINNER_DRAWING} lineWidth={lineWidthFor(WINNER_DRAWING)} label={nameOf(t, invention)} clock={clock} />
      <Marker size={50} level={1} style={{ lineHeight: 1.1, overflowWrap: "anywhere" }}>{nameOf(t, invention)}</Marker>
      <div style={{ fontSize: 44, fontWeight: 700, color: "var(--opg-marker-text)" }}>{coinsOf(t, invention)}</div>
      <div style={{ fontSize: 30, fontWeight: 700 }}>{creditsOf(t, invention, players)}</div>
    </Card>
  );
}

export function HostResult({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const play = useCue();
  const moment = useMoment(RESULT_BEATS, anchorAt(timerStartedAt, deadline, RESULT_MS), clock);
  const isOut = reached(moment, RESULT_BEATS, "winner");
  const live = isOut && moment.live;
  useEffect(() => {
    if (live) play("fanfare");
  }, [live, play]);
  const [best, ...rest] = view.inventions;
  if (best === undefined) return null;
  return (
    <div style={{ flexGrow: 1, display: "flex", alignItems: "center", gap: 64 }}>
      <div style={{ flex: "0 0 760px", display: "flex", flexDirection: "column", alignItems: "center", gap: 24 }}>
        {isOut ? (
          <FxIn live={live} preset="pop">
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24 }}>
              <Stamp size={46} tilt={-2}>{verdictOf(t, view.inventions)}</Stamp>
              <Winner invention={best} players={room.players} clock={clock} />
            </div>
          </FxIn>
        ) : (
          <Marker size={56} level={1}>{t.duel.votesAreIn}</Marker>
        )}
      </div>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        {rest.map((invention) => (
          <Row key={invention.slot} invention={invention} size={rowDrawing(rest.length)} players={room.players} clock={clock} />
        ))}
      </div>
    </div>
  );
}
