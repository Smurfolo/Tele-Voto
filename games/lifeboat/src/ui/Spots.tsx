// The TV's drawings for the challenges the dry players take part in: ropes, crates and the buoy.
import type { ServerClock } from "@opg/ui";
import { Marker } from "@opg/ui";
import { format, formatNumber, useLocale } from "@opg/i18n";
import { SPOT_COUNTS } from "../state";
import { spotName, useElapsed } from "./common";

const INK = "5px solid var(--opg-ink)";

export function Ropes() {
  return (
    <div style={{ alignSelf: "stretch", display: "flex", justifyContent: "space-evenly", width: "100%" }}>
      {Array.from({ length: SPOT_COUNTS.ropes }, (_, rope) => (
        <div key={rope} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ width: 26, flexGrow: 1, boxSizing: "border-box", borderLeft: INK, borderRight: INK, background: "repeating-linear-gradient(-45deg, #e8c48a 0 14px, #b98a48 14px 20px)" }} />
          <div style={{ width: 130, height: 130, marginBottom: 40, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--opg-card)", border: INK, borderRadius: "50%" }}>
            <Marker size={72}>{spotName("ropes", rope)}</Marker>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Crates() {
  return (
    <div style={{ display: "flex", justifyContent: "space-evenly", width: "100%" }}>
      {Array.from({ length: SPOT_COUNTS.crates }, (_, crate) => (
        <div key={crate} style={{ width: 190, height: 190, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", background: "#e8c48a", border: INK, borderRadius: 10, transform: `rotate(${crate % 2 === 0 ? -5 : 4}deg)` }}>
          <Marker size={96}>{spotName("crates", crate)}</Marker>
        </div>
      ))}
    </div>
  );
}

const SWAY_PX = 60;
const SWAY_PER_WAVE = 22;
const MAX_SWAY = 460;

export function Buoy({ clock, startedAt, waves }: { clock: ServerClock; startedAt: number; waves: number }) {
  const { t } = useLocale();
  const elapsed = useElapsed(clock, startedAt);
  const sway = Math.min(MAX_SWAY, SWAY_PX + waves * SWAY_PER_WAVE);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
      <Marker size={64}>{format(t.lifeboat.waves, { count: formatNumber(waves) })}</Marker>
      <div
        aria-hidden="true"
        style={{ width: 130, height: 130, boxSizing: "border-box", border: "34px dashed #c73328", outline: INK, background: "var(--opg-card)", borderRadius: "50%", transform: `translateX(${Math.sin(elapsed / 700) * sway}px)`, transition: "transform 0.1s linear" }}
      />
    </div>
  );
}
