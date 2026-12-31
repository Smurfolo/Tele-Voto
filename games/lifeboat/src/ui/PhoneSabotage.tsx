// The phones in a challenge where the dry players meddle: a spot to choose for either side, a buoy
// to hold on to for the swimmers, and waves to throw at it for everybody else.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button, Marker, PRESSABLE_CLASS } from "@opg/ui";
import { format, formatNumber, useLocale } from "@opg/i18n";
import { STEADY_MS, WAVES_EACH } from "../state";
import { Lifebuoy, SpotDrawing } from "./art";
import { spotName, type SpotType } from "./common";

const COLUMN = { display: "flex", flexDirection: "column", gap: 16, textAlign: "center" } as const;

/** A rope is almost three times as tall as it is wide. */
const DRAWING_WIDTHS = { ropes: 28, crates: 58 } satisfies Record<SpotType, number>;

interface SpotPickerProps {
  type: SpotType;
  count: number;
  title: string;
  detail: string;
  onPick: (spot: number) => void;
}

export function SpotPicker({ type, count, title, detail, onPick }: SpotPickerProps) {
  return (
    <div style={COLUMN}>
      <Marker size={30} level={1}>{title}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{detail}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {Array.from({ length: count }, (_, spot) => (
          <button
            key={spot}
            type="button"
            className={`opg-reset ${PRESSABLE_CLASS}`}
            onClick={() => onPick(spot)}
            style={{ minHeight: 100, background: "var(--opg-card)", border: "4px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)", textAlign: "center" }}
          >
            <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 14 }}>
              <SpotDrawing type={type} width={DRAWING_WIDTHS[type]} />
              <Marker size={48}>{spotName(type, spot)}</Marker>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function WaveMaker({ sent, onWave }: { sent: number; onWave: () => void }) {
  const { t } = useLocale();
  const left = Math.max(0, WAVES_EACH - sent);
  return (
    <div style={COLUMN}>
      <Marker size={30} level={1}>{t.lifeboat.waveTitle}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{t.lifeboat.waveDetail}</div>
      <Button fullWidth disabled={left === 0} onClick={onWave}>{t.lifeboat.sendWave}</Button>
      <div aria-live="polite" style={{ fontSize: 20, fontWeight: 700 }}>{format(t.lifeboat.wavesLeft, { count: formatNumber(left) })}</div>
    </div>
  );
}

interface Point {
  x: number;
  y: number;
}

const BUOY_PX = 104;
/** A little more than the buoy's own radius: a finger hides what it is touching. */
const GRIP_PX = 62;
const CALM_SPEED = 1;
const SPEED_PER_WAVE = 0.13;
const MAX_SPEED = 3;
/** A phone that skipped frames is not made to pay for them all at once. */
const MAX_FRAME_MS = 100;

/** The buoy's path, as a share of the pad. `phase` only ever moves on, so a wave never makes it jump. */
function buoyAt(phase: number): Point {
  return { x: 0.5 + 0.32 * Math.sin(phase), y: 0.5 + 0.28 * Math.sin(phase * 1.6) };
}

interface Run {
  phase: number;
  elapsedMs: number;
  heldMs: number;
}

const START: Run = { phase: 0, elapsedMs: 0, heldMs: 0 };

/** Rolls the run on by one frame; time only starts to count at the first touch. */
function nextRun(run: Run, frameMs: number, { isOn, waves }: { isOn: boolean; waves: number }): Run {
  const speed = Math.min(MAX_SPEED, CALM_SPEED + waves * SPEED_PER_WAVE);
  const hasStarted = isOn || run.elapsedMs > 0;
  return {
    phase: run.phase + (hasStarted ? (frameMs / 1000) * speed : 0),
    elapsedMs: run.elapsedMs + (hasStarted ? frameMs : 0),
    heldMs: run.heldMs + (isOn ? frameMs : 0),
  };
}

function isOnBuoy(finger: Point | null, pad: HTMLElement | null, phase: number): boolean {
  if (finger === null || pad === null) return false;
  const buoy = buoyAt(phase);
  return Math.hypot(finger.x - buoy.x * pad.clientWidth, finger.y - buoy.y * pad.clientHeight) <= GRIP_PX;
}

/** Measured here on the phone, so a slow network costs nobody their grip. */
export function SteadyPad({ waves, onDone }: { waves: number; onDone: (heldMs: number) => void }) {
  const { t } = useLocale();
  const pad = useRef<HTMLDivElement | null>(null);
  const finger = useRef<Point | null>(null);
  const latest = useRef({ waves, onDone });
  const [run, setRun] = useState(START);
  useEffect(() => {
    latest.current = { waves, onDone };
  }, [waves, onDone]);
  useEffect(() => {
    let current = START;
    let last: number | null = null;
    let frame = 0;
    const roll = (now: number) => {
      const frameMs = last === null ? 0 : Math.min(MAX_FRAME_MS, now - last);
      last = now;
      current = nextRun(current, frameMs, { isOn: isOnBuoy(finger.current, pad.current, current.phase), waves: latest.current.waves });
      setRun(current);
      if (current.elapsedMs >= STEADY_MS) latest.current.onDone(Math.min(STEADY_MS, Math.round(current.heldMs)));
      else frame = requestAnimationFrame(roll);
    };
    frame = requestAnimationFrame(roll);
    return () => cancelAnimationFrame(frame);
  }, []);
  const follow = ({ clientX, clientY, currentTarget }: PointerEvent<HTMLDivElement>) => {
    const box = currentTarget.getBoundingClientRect();
    finger.current = { x: clientX - box.left, y: clientY - box.top };
  };
  const letGo = () => {
    finger.current = null;
  };
  const buoy = buoyAt(run.phase);
  const secondsLeft = Math.ceil((STEADY_MS - run.elapsedMs) / 1000);
  return (
    <div style={COLUMN}>
      <Marker size={30} level={1}>{t.lifeboat.challenges.steady}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{t.lifeboat.steadyDetail}</div>
      <div
        ref={pad}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (finger.current !== null) follow(event);
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        style={{ position: "relative", height: 320, overflow: "hidden", touchAction: "none", userSelect: "none", background: "#cfe3f7", border: "4px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)" }}
      >
        <div
          aria-hidden="true"
          data-testid="buoy"
          style={{
            position: "absolute", left: `${buoy.x * 100}%`, top: `${buoy.y * 100}%`, width: BUOY_PX, height: BUOY_PX, margin: `${-BUOY_PX / 2}px 0 0 ${-BUOY_PX / 2}px`, pointerEvents: "none",
          }}
        >
          <Lifebuoy size={BUOY_PX} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 18, fontWeight: 700 }}>
        <span>{format(t.lifeboat.timeLeft, { seconds: formatNumber(secondsLeft) })}</span>
        <span>{format(t.lifeboat.waves, { count: formatNumber(waves) })}</span>
      </div>
    </div>
  );
}
