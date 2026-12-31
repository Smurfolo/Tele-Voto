// The TV's drawings for the challenges the dry players take part in: ropes, crates and the buoy.
import type { ServerClock } from "@opg/ui";
import { Marker } from "@opg/ui";
import { format, formatNumber, useLocale } from "@opg/i18n";
import { SPOT_COUNTS } from "../state";
import { Lifebuoy, ShipSide, SpotDrawing, Swell } from "./art";
import { spotName, useElapsed, type SpotType } from "./common";

/** The letter or number of a spot, on a disc that reads over any drawing. */
function Tag({ type, spot }: { type: SpotType; spot: number }) {
  return (
    <div style={{ position: "relative", width: 96, height: 96, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--opg-card)", border: "5px solid var(--opg-ink)", borderRadius: "50%" }}>
      <Marker size={60}>{spotName(type, spot)}</Marker>
    </div>
  );
}

export function Ropes() {
  return (
    <>
      <Swell height={70} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 48, display: "flex", justifyContent: "space-evenly" }}>
        {Array.from({ length: SPOT_COUNTS.ropes }, (_, rope) => (
          <div key={rope} style={{ position: "relative", width: 112, display: "flex", justifyContent: "center" }}>
            <SpotDrawing type="ropes" width={112} />
            <div style={{ position: "absolute", top: 92, left: 8 }}><Tag type="ropes" spot={rope} /></div>
          </div>
        ))}
      </div>
      <ShipSide />
    </>
  );
}

export function Crates() {
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 60, display: "flex", justifyContent: "space-evenly" }}>
        {Array.from({ length: SPOT_COUNTS.crates }, (_, crate) => (
          <div key={crate} style={{ position: "relative", marginTop: crate % 2 === 0 ? 0 : 26, transform: `rotate(${crate % 2 === 0 ? -6 : 5}deg)` }}>
            <SpotDrawing type="crates" width={230} />
            <div style={{ position: "absolute", left: 67, top: 50 }}><Tag type="crates" spot={crate} /></div>
          </div>
        ))}
      </div>
      <Swell height={110} />
    </>
  );
}

const SWAY_PX = 60;
const SWAY_PER_WAVE = 22;
const MAX_SWAY = 460;

export function Buoy({ clock, startedAt, waves }: { clock: ServerClock; startedAt: number; waves: number }) {
  const { t } = useLocale();
  const elapsed = useElapsed(clock, startedAt);
  const sway = Math.min(MAX_SWAY, SWAY_PX + waves * SWAY_PER_WAVE);
  const lean = Math.sin(elapsed / 700);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 24 }}>
        <Marker size={64}>{format(t.lifeboat.waves, { count: formatNumber(waves) })}</Marker>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 26, display: "flex", justifyContent: "center" }}>
        <div style={{ transform: `translateX(${lean * sway}px) rotate(${lean * 18}deg)`, transition: "transform 0.1s linear" }}>
          <Lifebuoy size={200} />
        </div>
      </div>
      <Swell />
    </>
  );
}
