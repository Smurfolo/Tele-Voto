// The TV during a swimmers' challenge: the shoal, the signals or the breath to hold.
import { Card, Marker, Timer, type ServerClock } from "@opg/ui";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import { SHOAL_LEAD_MS, SHOAL_SHOWN_MS, SIGNAL_LEAD_MS, SIGNAL_MS, type Challenge, type Fish, type LifeboatHostView } from "../state";
import { secondsText, SIGNALS, useElapsed } from "./common";
import { Crew, WATER } from "./Crew";
import type { HostProps } from "./Host";
import { useSinkingMusic } from "./Ship";
import { Buoy, Crates, Ropes } from "./Spots";

/** The part of a signal's turn it is lit for: the gap tells two of the same apart. */
const LIT_SHARE = 0.7;

type Of<T extends Challenge["type"]> = { challenge: Extract<Challenge, { type: T }>; clock: ServerClock };

function FishDrawing({ fish }: { fish: Fish }) {
  return (
    <svg
      viewBox="0 0 60 34"
      aria-hidden="true"
      style={{ position: "absolute", left: `${fish.x}%`, top: `${fish.y}%`, width: `${fish.size}%`, transform: fish.left ? "scaleX(-1)" : undefined }}
    >
      <path d="M14 17 2 6v22z" fill="#ffbe7a" stroke="#2b2b2b" strokeWidth={3} strokeLinejoin="round" />
      <ellipse cx="34" cy="17" rx="22" ry="13" fill="#ffbe7a" stroke="#2b2b2b" strokeWidth={3} />
      <circle cx="46" cy="13" r="2.6" fill="#2b2b2b" />
    </svg>
  );
}

function Shoal({ challenge, clock }: Of<"shoal">) {
  const { t } = useLocale();
  const swimming = useElapsed(clock, challenge.startedAt) - SHOAL_LEAD_MS;
  if (swimming < 0) return <Marker size={72}>{t.lifeboat.shoalWatch}</Marker>;
  if (swimming >= SHOAL_SHOWN_MS) return <Marker size={72}>{t.lifeboat.shoalGone}</Marker>;
  return <>{challenge.fish.map((fish) => <FishDrawing key={`${fish.x}:${fish.y}`} fish={fish} />)}</>;
}

function Signals({ challenge, clock }: Of<"signals">) {
  const { t } = useLocale();
  const turns = (useElapsed(clock, challenge.startedAt) - SIGNAL_LEAD_MS) / SIGNAL_MS;
  if (turns < 0) return <Marker size={72}>{t.lifeboat.signalsWatch}</Marker>;
  if (turns >= challenge.sequence.length) return <Marker size={72}>{t.lifeboat.signalsGo}</Marker>;
  const isLit = turns % 1 < LIT_SHARE;
  const lit = isLit ? challenge.sequence[Math.floor(turns)] : null;
  return (
    <div style={{ display: "flex", gap: 64 }}>
      {SIGNALS.map(({ glyph, color, name }, index) => (
        <div
          key={name}
          style={{
            width: 240, height: 240, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 150, lineHeight: 1,
            color: lit === index ? "#ffffff" : "var(--opg-muted)", background: lit === index ? color : "var(--opg-card)",
            border: "5px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)",
          }}
        >
          {glyph}
        </div>
      ))}
    </div>
  );
}

function Breath({ challenge }: Of<"breath">) {
  const { t } = useLocale();
  return <Marker size={150}>{format(t.lifeboat.heldFor, { seconds: secondsText(challenge.targetMs) })}</Marker>;
}

function Arena({ challenge, clock, waves }: { challenge: Challenge; clock: ServerClock; waves: number }) {
  switch (challenge.type) {
    case "shoal":
      return <Shoal challenge={challenge} clock={clock} />;
    case "signals":
      return <Signals challenge={challenge} clock={clock} />;
    case "steady":
      return <Buoy clock={clock} startedAt={challenge.startedAt} waves={waves} />;
    case "ropes":
      return <Ropes />;
    case "crates":
      return <Crates />;
    case "breath":
    default:
      return <Breath challenge={challenge} clock={clock} />;
  }
}

function ruleOf(t: Dictionary, { overboard }: LifeboatHostView, { type }: Challenge): string {
  if (type === "ropes") return t.lifeboat.ropesRule;
  if (type === "crates") return t.lifeboat.cratesRule;
  const places = overboard.length === 1 ? t.lifeboat.aloneRule : t.lifeboat.halfRule;
  return type === "steady" ? `${t.lifeboat.steadyRule} ${places}` : places;
}

export function HostChallenge({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const { challenge } = view;
  useSinkingMusic(view);
  if (challenge === null) return null;
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 48 }}>
        <div>
          <Marker size={60} level={1}>{t.lifeboat.challenges[challenge.type]}</Marker>
          <div style={{ marginTop: 8, fontSize: 34, fontWeight: 700 }}>{ruleOf(t, view, challenge)}</div>
        </div>
        <Timer deadline={deadline} clock={clock} size={150} startedAt={timerStartedAt} ticks />
      </div>
      <Card background={WATER} style={{ position: "relative", height: 380, boxSizing: "border-box", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <Arena challenge={challenge} clock={clock} waves={view.waves} />
      </Card>
      <Crew view={view} players={room.players} />
    </div>
  );
}
