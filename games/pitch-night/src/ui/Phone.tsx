// Pitch Night on a phone. Beside a TV the drawing on stage is never here: everyone looks up for that.
import { useState, type ComponentProps, type ReactNode } from "react";
import { Button, Card, EyesOnTv, Marker, MomentCard, PhaseEnter, PhoneProgress, phoneRoomCode, PhoneScreen, PhoneStrip, playerAvatar, PRESSABLE_CLASS, SentCard, TextInput, Timer, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import { PROBLEM_MAX_LENGTH, type PitchAction, type PitchHostView, type PitchPhase, type PitchPlayerView } from "../state";
import { progressOf } from "./common";
import { PhoneDraw } from "./PhoneDraw";
import { PhoneInvest } from "./PhoneInvest";
import { PhoneResult } from "./PhoneResult";
import { StagePitch } from "./PhoneStage";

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

/** With no TV, who the room is still waiting for. */
function Progress({ stage, room }: PhoneProps) {
  return stage === null ? null : <PhoneProgress playerIds={stage.playerIds} doneIds={stage.doneIds} players={room.players} />;
}

function Sent(props: PhoneProps) {
  return (
    <>
      <SentCard />
      <Progress {...props} />
    </>
  );
}

function Problem(props: PhoneProps) {
  const { view, send } = props;
  if (view.myProblem !== null) return <Sent {...props} />;
  return <ProblemForm suggestions={view.suggestions} onSend={(text) => send({ type: "problem", text })} />;
}

function Draw(props: PhoneProps) {
  const { task } = props.view;
  if (task === null || task.done) return <Sent {...props} />;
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

/** How tall the rest of the screen gets around the drawing, the reactions at the bottom included. */
const RESERVE = { selling: 480, listening: 430 };

/** With no TV, the drawing is on every phone, and the seller's has the button under it. */
function StagedPitch({ view, room, clock, send, stage }: PhoneProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const invention = stage?.inventions[0];
  if (invention === undefined) return null;
  const { isPresenter, presenterId, onStage } = view;
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 10 }}>
      {isPresenter ? <Marker size={28} level={1} style={{ textAlign: "center", lineHeight: 1.1 }}>{copy.youPresent}</Marker> : null}
      <StagePitch invention={invention} clock={clock} reserve={isPresenter ? RESERVE.selling : RESERVE.listening} presenterId={presenterId} players={room.players} isPresenter={isPresenter} />
      {onStage?.isMine === true && !isPresenter ? <div style={{ fontSize: 17, textAlign: "center" }}><b>{copy.yours}</b> {copy.yoursHint}</div> : null}
      {isPresenter ? <Button fullWidth onClick={() => send({ type: "pitch-done", pitch: view.pitchNumber - 1 })}>{copy.finishPitch}</Button> : null}
      {isPresenter ? <div style={{ fontSize: 17, lineHeight: 1.3, textAlign: "center" }}>{copy.youPresentHintPhones}</div> : null}
    </div>
  );
}

function Pitch(props: PhoneProps) {
  const { t } = useLocale();
  if (props.stage !== null) return <StagedPitch {...props} />;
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

function Invest(props: PhoneProps) {
  const { view, clock, send } = props;
  if (view.myInvestment !== null || view.offers.every((offer) => offer.isMine)) return <Sent {...props} />;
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
  const { view, room, deadline, clock } = props;
  const Phase = PHASES[view.phase];
  const isDrawing = view.phase === "draw" && view.task?.done === false;
  return (
    <PhoneScreen fit={isDrawing} roomCode={phoneRoomCode(room)}>
      <PhoneStrip gameName={t.pitchNight.title} progress={progressOf(t, view)} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.phase}:${view.pitchNumber}`}>
        <Phase {...props} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
