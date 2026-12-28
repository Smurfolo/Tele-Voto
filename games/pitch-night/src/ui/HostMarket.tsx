// Every invention side by side while the room decides where its coins go.
import { Card, DoodleView, Marker, Timer, useMusic } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { HostProps } from "./Host";

const DRAWING = 230;

export function HostMarket({ view, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  useMusic("tension");
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 48 }}>
        <div>
          <Marker size={56} level={1}>{copy.investTitle}</Marker>
          <div style={{ fontSize: 32 }}>{copy.investDetail}</div>
          <div style={{ fontSize: 30, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>
            {format(t.duel.votedOfTotal, { voted: view.doneIds.length, total: view.playerIds.length })}
          </div>
        </div>
        <Timer deadline={deadline} clock={clock} size={150} startedAt={timerStartedAt} ticks />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 24 }}>
        {view.inventions.map((invention) => {
          const name = invention.name === "" ? copy.unnamed : invention.name;
          return (
            <Card key={invention.slot} variant="M" style={{ width: 412, padding: "14px 16px 12px", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <DoodleView doodle={invention.doodle} size={DRAWING} label={name} clock={clock} />
              <Marker size={30} style={{ textAlign: "center", lineHeight: 1.1, overflowWrap: "anywhere" }}>{name}</Marker>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
