// The captain, his ship going down, and the sea coming up behind everything on the TV.
import { useLocale } from "@opg/i18n";
import { useMusic } from "@opg/ui";
import type { LifeboatHostView } from "../state";
import { captainLine } from "./captain";
import type { HostProps } from "./Host";

/** How far gone the ship is, from 0 to 1. */
export function sinkingOf({ isRace, questionNumber, questionCount }: LifeboatHostView): number {
  return isRace ? 1 : (questionNumber - 1) / Math.max(1, questionCount);
}

/** Past this much of the sinking the music starts to run. */
const PANIC_AT = 0.6;

export function useSinkingMusic(view: LifeboatHostView): void {
  useMusic(sinkingOf(view) >= PANIC_AT ? "panic" : "tension");
}

const SEA_LOW = 5;
const SEA_RISE = 45;

export function Sea({ view }: { view: LifeboatHostView }) {
  const height = SEA_LOW + SEA_RISE * sinkingOf(view);
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${height}%`, zIndex: -1, transition: "height 2.5s ease-in-out" }}>
      <svg viewBox="0 0 1920 40" preserveAspectRatio="none" style={{ display: "block", width: "100%", height: 40 }}>
        <path d="M0 40V22q120-28 240 0t240 0 240 0 240 0 240 0 240 0 240 0 240 0V40z" fill="#dcebf8" />
      </svg>
      <div style={{ height: "calc(100% - 39px)", marginTop: -1, background: "#dcebf8" }} />
    </div>
  );
}

const INK = { stroke: "#2b2b2b", strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const MAX_TILT = 32;
const MAX_DROP = 34;

export function Ship({ view }: { view: LifeboatHostView }) {
  const sinking = sinkingOf(view);
  return (
    <svg width={170} height={150} viewBox="0 0 170 150" aria-hidden="true" style={{ flex: "none", overflow: "hidden" }}>
      <g style={{ transform: `translateY(${sinking * MAX_DROP}px) rotate(${sinking * MAX_TILT}deg)`, transformOrigin: "85px 100px", transition: "transform 2.5s ease-in-out" }}>
        <path d="M62 40h20v26H62zM92 34h20v32H92z" fill="#ffbe7a" {...INK} />
        <path d="M46 66h82v24H46z" fill="#ffffff" {...INK} />
        <path d="M14 90h142l-20 36H36z" fill="#c73328" {...INK} />
        <circle cx="64" cy="78" r="5" fill="#2b2b2b" />
        <circle cx="86" cy="78" r="5" fill="#2b2b2b" />
        <circle cx="108" cy="78" r="5" fill="#2b2b2b" />
      </g>
      <path d="M0 150v-26q14-12 28 0t28 0 28 0 28 0 28 0 30 0v26z" fill="#cfe3f7" {...INK} />
    </svg>
  );
}

function CaptainFace() {
  return (
    <svg width={72} height={72} viewBox="0 0 80 80" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="40" cy="46" r="24" fill="#ffd9b8" {...INK} />
      <path d="M17 52q4 26 23 26t23-26q-10 8-23 8t-23-8z" fill="#ffffff" {...INK} />
      <path d="M12 30q4-22 28-22t28 22z" fill="#2563a8" {...INK} />
      <path d="M10 30h60v7H10z" fill="#ffffff" {...INK} />
      <circle cx="31" cy="46" r="3" fill="#2b2b2b" />
      <circle cx="49" cy="46" r="3" fill="#2b2b2b" />
      <path d="M34 65h12" fill="none" {...INK} />
    </svg>
  );
}

export function Captain({ view, room, centered = false }: Pick<HostProps, "view" | "room"> & { centered?: boolean }) {
  const { t, locale } = useLocale();
  return (
    <div style={{ minWidth: 0, minHeight: 72, display: "flex", alignItems: "center", justifyContent: centered ? "center" : "flex-start", gap: 18 }}>
      <CaptainFace />
      <div style={{ minWidth: 0, padding: "6px 22px", background: "var(--opg-card)", border: "3px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)", fontSize: 30, fontWeight: 700, lineHeight: 1.2, overflowWrap: "anywhere" }}>
        {captainLine(view, room.players, locale, t.common.someone)}
      </div>
    </div>
  );
}
