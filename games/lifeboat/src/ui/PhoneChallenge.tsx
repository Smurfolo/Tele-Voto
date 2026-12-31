// A swimmer's phone: a number to type, signals to tap back, or a breath to hold. The time held is
// measured here, on the phone, so a slow network costs nobody anything.
import { useState, type SyntheticEvent } from "react";
import { Button, EyesOnTv, Marker, PRESSABLE_CLASS, SentCard, TextInput } from "@opg/ui";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import { MAX_GUESS, MAX_HOLD_MS, SEQUENCE_LENGTH, SPOT_COUNTS, type Attempt, type LifeboatPlayerView } from "../state";
import { secondsText, SIGNALS, type SpotType } from "./common";
import type { PhoneProps } from "./Phone";
import { SpotPicker, SteadyPad, WaveMaker } from "./PhoneSabotage";

interface Sending {
  onSend: (value: Attempt) => void;
}

const COLUMN = { display: "flex", flexDirection: "column", gap: 16 } as const;

function ShoalForm({ onSend }: Sending) {
  const { t } = useLocale();
  const [text, setText] = useState("");
  const count = Number.parseInt(text, 10);
  const isReady = count >= 0 && count <= MAX_GUESS;
  const send = () => {
    if (isReady) onSend([count]);
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      style={COLUMN}
    >
      <TextInput value={text} onChange={(next) => setText(next.replace(/\D/g, ""))} label={t.lifeboat.challenges.shoal} inputMode="numeric" maxLength={3} autoComplete="off" size="lg" hint={t.lifeboat.lookAtTv} />
      <Button fullWidth disabled={!isReady} onClick={send}>{t.lifeboat.send}</Button>
    </form>
  );
}

function SignalsPad({ onSend }: Sending) {
  const { t } = useLocale();
  const [taps, setTaps] = useState<number[]>([]);
  const tap = (signal: number) => {
    const next = [...taps, signal];
    setTaps(next);
    if (next.length === SEQUENCE_LENGTH) onSend(next);
  };
  return (
    <div style={COLUMN}>
      <Marker size={28} level={1}>{t.lifeboat.challenges.signals}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700 }}>{t.lifeboat.lookAtTv}</div>
      <div aria-live="polite" style={{ minHeight: 40, fontSize: 28, letterSpacing: 6 }}>
        {taps.map((signal) => SIGNALS[signal]?.glyph ?? "").join("")}
        <span style={{ color: "var(--opg-muted)" }}>{"·".repeat(SEQUENCE_LENGTH - taps.length)}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {SIGNALS.map(({ glyph, color, name }, signal) => (
          <button
            key={name}
            type="button"
            className={`opg-reset ${PRESSABLE_CLASS}`}
            aria-label={t.lifeboat.signalNames[name]}
            disabled={taps.length >= SEQUENCE_LENGTH}
            onClick={() => tap(signal)}
            style={{ height: 112, fontSize: 64, lineHeight: 1, color, background: "var(--opg-card)", border: "4px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)", textAlign: "center" }}
          >
            {glyph}
          </button>
        ))}
      </div>
      <Button variant="secondary" fullWidth disabled={taps.length === 0} onClick={() => setTaps([])}>{t.lifeboat.startOver}</Button>
    </div>
  );
}

function BreathButton({ targetMs, onSend }: Sending & { targetMs: number }) {
  const { t } = useLocale();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const press = ({ timeStamp }: SyntheticEvent) => {
    if (startedAt === null) setStartedAt(timeStamp);
    else onSend([Math.min(MAX_HOLD_MS, Math.round(timeStamp - startedAt))]);
  };
  const isHolding = startedAt !== null;
  return (
    <div style={{ ...COLUMN, textAlign: "center" }}>
      <Marker size={30} level={1}>{t.lifeboat.challenges.breath}</Marker>
      <Marker size={52}>{format(t.lifeboat.heldFor, { seconds: secondsText(targetMs) })}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{t.lifeboat.breathDetail}</div>
      <button
        type="button"
        className={`opg-reset ${PRESSABLE_CLASS}`}
        onClick={press}
        style={{ minHeight: 200, padding: 16, fontSize: 32, fontWeight: 700, textAlign: "center", background: isHolding ? "var(--opg-highlight)" : "var(--opg-card)", border: "5px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)" }}
      >
        {isHolding ? t.lifeboat.comeUp : t.lifeboat.goUnder}
      </button>
    </div>
  );
}

function isSpotType(type: string): type is SpotType {
  return type === "ropes" || type === "crates";
}

function spotCopy(t: Dictionary, type: SpotType, isSaboteur: boolean) {
  const copy = t.lifeboat;
  if (isSaboteur) return type === "ropes" ? { title: copy.cutTitle, detail: copy.cutDetail } : { title: copy.hideTitle, detail: copy.hideDetail };
  return { title: copy.challenges[type], detail: type === "ropes" ? copy.climbDetail : copy.clingDetail };
}

type OwnChallenge = NonNullable<LifeboatPlayerView["challenge"]>;

function Meddling({ view, send, challenge: { type, sabotage } }: Pick<PhoneProps, "view" | "send"> & { challenge: OwnChallenge }) {
  const { t } = useLocale();
  const { mySabotages, questionIndex: question } = view;
  if (sabotage === null) return <EyesOnTv fill title={t.lifeboat.dryTitle} detail={t.lifeboat.dryDetail} />;
  const meddle = (spot: number) => send({ type: "sabotage", question, spot });
  if (!isSpotType(type)) return <WaveMaker sent={mySabotages} onWave={() => meddle(0)} />;
  if (mySabotages > 0) return <SentCard title={t.lifeboat.meddled} />;
  return <SpotPicker type={type} count={sabotage} {...spotCopy(t, type, true)} onPick={meddle} />;
}

function Swimming({ view, challenge, onSend }: Sending & { view: LifeboatPlayerView; challenge: OwnChallenge }) {
  const { t } = useLocale();
  const { type } = challenge;
  if (isSpotType(type)) return <SpotPicker type={type} count={SPOT_COUNTS[type]} {...spotCopy(t, type, false)} onPick={(spot) => onSend([spot])} />;
  if (type === "steady") return <SteadyPad waves={view.waves} onDone={(heldMs) => onSend([heldMs])} />;
  if (type === "shoal") return <ShoalForm onSend={onSend} />;
  if (type === "signals") return <SignalsPad onSend={onSend} />;
  return <BreathButton targetMs={challenge.targetMs ?? 0} onSend={onSend} />;
}

export function PhoneChallenge({ view, send }: Pick<PhoneProps, "view" | "send">) {
  const { challenge } = view;
  if (challenge === null) return null;
  if (!view.isOverboard) return <Meddling view={view} send={send} challenge={challenge} />;
  if (view.myAttempt !== null) return <SentCard />;
  return <Swimming view={view} challenge={challenge} onSend={(value) => send({ type: "attempt", question: view.questionIndex, value })} />;
}
