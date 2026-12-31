// The results: the best funded invention large, the rest in a list, and who was behind each.
import { useEffect } from "react";
import { anchorAt, Card, DoodleView, FxIn, lineWidthFor, Marker, playerName, reached, Stamp, useCue, useMoment, type Beat } from "@opg/ui";
import { format, pickPluralByCount, useLocale, type Dictionary } from "@opg/i18n";
import type { PlayerSummary } from "@opg/protocol";
import { RESULT_MS, type InventionView } from "../state";
import type { HostProps } from "./Host";

const BEATS: readonly Beat[] = [
  { id: "field", atMs: 0 },
  { id: "winner", atMs: 3000 },
];

function coins(t: Dictionary, invention: InventionView): string {
  const count = invention.funding?.tokens ?? 0;
  return format(pickPluralByCount(count, t.pitchNight.tokens), { count });
}

function credits(t: Dictionary, { inventorId, presenterId }: InventionView, players: readonly PlayerSummary[]): string {
  const lines = [
    inventorId === null ? null : format(t.pitchNight.inventedBy, { name: playerName(players, inventorId, t.common.someone) }),
    presenterId === null ? null : format(t.pitchNight.soldBy, { name: playerName(players, presenterId, t.common.someone) }),
  ];
  return lines.filter((line) => line !== null).join(" · ");
}

function nameOf(t: Dictionary, { name }: InventionView): string {
  return name === "" ? t.pitchNight.unnamed : name;
}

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
          <div style={{ flexShrink: 0, color: "var(--opg-marker-text)" }}>{coins(t, invention)}</div>
        </div>
        <div style={{ fontSize: 28, lineHeight: 1.2, color: "var(--opg-ink-secondary)" }}>{credits(t, invention, players)}</div>
      </div>
    </Card>
  );
}

/** Several can share the most coins; with none invested there is no winner at all. */
function verdictOf(t: Dictionary, inventions: readonly InventionView[]): string {
  const top = inventions[0]?.funding?.tokens ?? 0;
  if (top === 0) return t.pitchNight.nobodyInvested;
  const best = inventions.filter(({ funding }) => funding?.tokens === top);
  return best.length > 1 ? t.pitchNight.winners : t.pitchNight.winner;
}

function Winner({ invention, players, clock }: { invention: InventionView; players: PlayerSummary[]; clock: HostProps["clock"] }) {
  const { t } = useLocale();
  return (
    <Card tilt={-0.6} background="var(--opg-highlight-soft)" style={{ padding: "24px 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
      <DoodleView doodle={invention.doodle} size={WINNER_DRAWING} lineWidth={lineWidthFor(WINNER_DRAWING)} label={nameOf(t, invention)} clock={clock} />
      <Marker size={50} level={1} style={{ lineHeight: 1.1, overflowWrap: "anywhere" }}>{nameOf(t, invention)}</Marker>
      <div style={{ fontSize: 44, fontWeight: 700, color: "var(--opg-marker-text)" }}>{coins(t, invention)}</div>
      <div style={{ fontSize: 30, fontWeight: 700 }}>{credits(t, invention, players)}</div>
    </Card>
  );
}

export function HostResult({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const play = useCue();
  const moment = useMoment(BEATS, anchorAt(timerStartedAt, deadline, RESULT_MS), clock);
  const isOut = reached(moment, BEATS, "winner");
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
