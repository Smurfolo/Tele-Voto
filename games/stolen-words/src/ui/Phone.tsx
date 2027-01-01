// Stolen Words on a phone: three harmless questions, two awkward ones built out of tiles, the duels.
import { useState, type ComponentProps } from "react";
import { Button, Card, DuelPhoneFrame, Marker, SentCard, TextInput, type GameUi } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { REPLY_MAX_LENGTH, type OpenerTask, type StolenAction, type StolenHostView, type StolenPlayerView } from "../state";
import { Composer } from "./Composer";

type PhoneProps = ComponentProps<GameUi<StolenHostView, StolenPlayerView, StolenAction>["Phone"]>;
type DeskProps = Pick<PhoneProps, "view" | "send">;

function ReplyForm({ task, number, count, onSend }: { task: OpenerTask; number: number; count: number; onSend: (text: string) => void }) {
  const { t } = useLocale();
  const copy = t.stolenWords;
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
        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{format(copy.questionOf, { number, count })}</div>
        <Marker size={26} level={1} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{task.question}</Marker>
      </Card>
      <TextInput
        value={text}
        onChange={setText}
        label={copy.replyLabel}
        placeholder={copy.replyPlaceholder}
        maxLength={REPLY_MAX_LENGTH}
        autoComplete="off"
        hint={copy.replyHint}
      />
      <Button fullWidth disabled={!ready} onClick={send}>{copy.send}</Button>
    </form>
  );
}

function Collect({ view, send }: DeskProps) {
  const { openers } = view;
  const at = openers.findIndex((opener) => opener.reply === null);
  const task = openers[at];
  if (task === undefined) return <SentCard />;
  return (
    <ReplyForm
      key={`${view.roundNumber}:${task.opener}`}
      task={task}
      number={at + 1}
      count={openers.length}
      onSend={(text) => send({ type: "reply", round: view.roundNumber - 1, opener: task.opener, text })}
    />
  );
}

function Compose({ view, send }: DeskProps) {
  const { tasks } = view;
  const at = tasks.findIndex((task) => task.answer === null);
  const task = tasks[at];
  if (task === undefined) return <SentCard />;
  return (
    <Composer
      key={`${view.roundNumber}:${task.duel}`}
      task={task}
      number={at + 1}
      count={tasks.length}
      onSend={(tiles) => send({ type: "compose", round: view.roundNumber - 1, duel: task.duel, tiles })}
    />
  );
}

export function Phone({ view, room, deadline, timerStartedAt, clock, send, stage }: PhoneProps) {
  const { t } = useLocale();
  const Desk = view.phase === "collect" ? Collect : Compose;
  return (
    <DuelPhoneFrame
      gameName={t.stolenWords.title}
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
