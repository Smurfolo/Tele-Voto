// Snap Back on a phone: two prompts to answer, one after the other, then the duels.
import { useState, type ComponentProps } from "react";
import { Button, Card, DuelPhoneFrame, Marker, SentCard, TextInput, type GameUi } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { ANSWER_MAX_LENGTH, type SnapAction, type SnapHostView, type SnapPlayerView, type SnapTask } from "../state";

type PhoneProps = ComponentProps<GameUi<SnapHostView, SnapPlayerView, SnapAction>["Phone"]>;

function AnswerForm({ task, number, count, onSend }: { task: SnapTask; number: number; count: number; onSend: (text: string) => void }) {
  const { t } = useLocale();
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
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      <Card variant="M" tilt={-0.6} style={{ padding: "18px 18px 16px" }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{format(t.snapBack.promptOf, { number, count })}</div>
        <Marker size={27} level={1} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{task.prompt}</Marker>
      </Card>
      <TextInput
        value={text}
        onChange={setText}
        label={t.snapBack.answerLabel}
        placeholder={t.snapBack.answerPlaceholder}
        maxLength={ANSWER_MAX_LENGTH}
        autoComplete="off"
        hint={t.snapBack.answerHint}
      />
      <Button fullWidth disabled={!ready} onClick={send}>{t.snapBack.send}</Button>
    </form>
  );
}

function Desk({ view, send }: Pick<PhoneProps, "view" | "send">) {
  const { tasks } = view;
  const at = tasks.findIndex((task) => task.answer === null);
  const task = tasks[at];
  if (task === undefined) return <SentCard />;
  return (
    <AnswerForm
      key={`${view.roundNumber}:${task.duel}`}
      task={task}
      number={at + 1}
      count={tasks.length}
      onSend={(text) => send({ type: "answer", round: view.roundNumber - 1, duel: task.duel, text })}
    />
  );
}

export function Phone({ view, room, deadline, timerStartedAt, clock, send, stage }: PhoneProps) {
  const { t } = useLocale();
  return (
    <DuelPhoneFrame
      gameName={t.snapBack.title}
      view={view}
      room={room}
      deadline={deadline}
      timerStartedAt={timerStartedAt}
      clock={clock}
      onVote={(vote) => send({ type: "vote", ...vote })}
      stage={stage}
      desk={<Desk view={view} send={send} />}
    />
  );
}
