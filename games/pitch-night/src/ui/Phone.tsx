// Pitch Night on a phone. The drawing on stage is never here: everyone looks at the TV for that.
import { useState, type ComponentProps, type ReactNode } from "react";
import { Button, Card, EyesOnTv, Marker, MomentCard, PhaseEnter, PhoneScreen, PhoneStrip, playerAvatar, PRESSABLE_CLASS, SentCard, TextInput, Timer, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import { PROBLEM_MAX_LENGTH, type PitchAction, type PitchHostView, type PitchPhase, type PitchPlayerView } from "../state";
import { progressOf } from "./common";
import { PhoneDraw } from "./PhoneDraw";
import { PhoneInvest } from "./PhoneInvest";
import { PhoneResult } from "./PhoneResult";

export type PhoneProps = ComponentProps<GameUi<PitchHostView, PitchPlayerView, PitchAction>["Phone"]>;

function ProblemForm({ suggestions, onSend }: { suggestions: readonly string[]; onSend: (text: string) => void }) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const [text, setText] = useState("");
  const ready = text.trim() !== "";
  const send = () => {
    if (ready) onSend(text.trim());
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
    >
      <TextInput value={text} onChange={setText} label={copy.problemLabel} placeholder={copy.problemPlaceholder} maxLength={PROBLEM_MAX_LENGTH} autoComplete="off" />
      <Button fullWidth disabled={!ready} onClick={send}>{copy.send}</Button>
      <div style={{ marginTop: 8, fontSize: 18, fontWeight: 700 }}>{copy.orPickOne}</div>
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          className={`opg-reset ${PRESSABLE_CLASS}`}
          onClick={() => onSend(suggestion)}
          style={{ minHeight: 56, padding: "10px 16px", textAlign: "start", background: "var(--opg-card)", border: "3px solid var(--opg-ink)", borderRadius: "var(--opg-radius-m)", color: "var(--opg-ink)", fontSize: 18, fontWeight: 700, overflowWrap: "anywhere" }}
        >
          {suggestion}
        </button>
      ))}
    </form>
  );
}

function Problem({ view, send }: PhoneProps) {
  if (view.myProblem !== null) return <SentCard />;
  return <ProblemForm suggestions={view.suggestions} onSend={(text) => send({ type: "problem", text })} />;
}

function Draw(props: PhoneProps) {
  const { task } = props.view;
  if (task === null || task.done) return <SentCard />;
  return <PhoneDraw {...props} task={task} />;
}

function Selling({ view, room, send }: PhoneProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const name = view.onStage?.name ?? "";
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 18 }}>
      <MomentCard avatar={playerAvatar(room.players, room.you)}>
        <Marker size={38} level={1}>{copy.youPresent}</Marker>
        <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.35 }}>{copy.youPresentHint}</div>
      </MomentCard>
      <Card variant="M" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
        <Marker size={28}>{name === "" ? copy.unnamed : name}</Marker>
        <div style={{ fontSize: 18, lineHeight: 1.35, overflowWrap: "anywhere" }}>{view.onStage?.problem}</div>
      </Card>
      <Button fullWidth onClick={() => send({ type: "pitch-done", pitch: view.pitchNumber - 1 })}>{copy.finishPitch}</Button>
    </div>
  );
}

function Pitch(props: PhoneProps) {
  const { t } = useLocale();
  if (props.view.isPresenter) return <Selling {...props} />;
  if (props.view.onStage?.isMine === true) {
    return (
      <MomentCard avatar={playerAvatar(props.room.players, props.room.you)}>
        <Marker size={38} level={1}>{t.pitchNight.yours}</Marker>
        <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.35 }}>{t.pitchNight.yoursHint}</div>
      </MomentCard>
    );
  }
  return <EyesOnTv fill title={t.pitchNight.listen} />;
}

function Invest({ view, clock, send }: PhoneProps) {
  if (view.myInvestment !== null || view.offers.every((offer) => offer.isMine)) return <SentCard />;
  return <PhoneInvest offers={view.offers} clock={clock} onInvest={(tokens) => send({ type: "invest", tokens })} />;
}

const PHASES = {
  problem: Problem,
  draw: Draw,
  pitch: Pitch,
  invest: Invest,
  result: PhoneResult,
} satisfies Record<PitchPhase, (props: PhoneProps) => ReactNode>;

export function Phone(props: PhoneProps) {
  const { t } = useLocale();
  const { view, deadline, clock } = props;
  const Phase = PHASES[view.phase];
  const isDrawing = view.phase === "draw" && view.task?.done === false;
  return (
    <PhoneScreen fit={isDrawing}>
      <PhoneStrip gameName={t.pitchNight.title} progress={progressOf(t, view)} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.phase}:${view.pitchNumber}`}>
        <Phase {...props} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
