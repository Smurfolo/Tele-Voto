// The workshop: somebody's problem, a name for the gadget and the pad. The strokes go to the room as
// they are drawn and are mirrored on the phone, so neither a reload nor the bell loses them.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Button, DoodlePad, playerName, restoreDoodleMirror, sendStrokes, SQUIGGLE_DOODLE, StickyNote, TextInput, useFitSquare, writeDoodleMirror,
  type StrokeActions,
} from "@opg/ui";
import { emptyDoodle, type Doodle, type DoodleEdit } from "@opg/sdk";
import { format, useLocale } from "@opg/i18n";
import { NAME_MAX_LENGTH, type DrawTask, type PitchAction } from "../state";
import type { PhoneProps } from "./Phone";

const GAP = 10;
const PAD_MIN = 140;
const PAD_MAX = 320;
/** Typing that stops for this long is saved: often enough for the bell, not a message a letter. */
const NAME_PAUSE_MS = 600;
/** The last row, in flow: a screen too short scrolls its middle, and the action stays in sight. */
const BAR: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 8, background: "var(--opg-paper)", margin: "0 -18px -28px", padding: "8px 18px 12px" };
const PAD_AREA: CSSProperties = { flex: "1 1 0", minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "stretch" };

const ACTIONS: StrokeActions<Extract<PitchAction, DoodleEdit>> = {
  strokes: (from, strokes) => ({ type: "strokes", from, strokes }),
  truncate: (from, to) => ({ type: "truncate", from, to }),
};

/** The drawing on this phone, kept in step with the room's copy. */
function useUpload(key: string, ack: number, send: (action: PitchAction) => void) {
  const [{ initialDoodle, canTruncate }] = useState(() => {
    const restored = restoreDoodleMirror(key, ack);
    return { initialDoodle: restored, canTruncate: ack === 0 || restored !== undefined };
  });
  const sent = useRef(ack);
  const latest = useRef<Doodle>(initialDoodle ?? emptyDoodle());
  const upload = useCallback(
    (doodle: Doodle, mayTruncate: boolean) => {
      latest.current = doodle;
      writeDoodleMirror(key, doodle);
      sent.current = sendStrokes({ send, actions: ACTIONS, from: sent.current, doodle, canTruncate: mayTruncate });
    },
    [key, send],
  );
  useEffect(() => {
    if (sent.current > ack) sent.current = ack;
    sent.current = sendStrokes({ send, actions: ACTIONS, from: sent.current, doodle: latest.current });
  }, [ack, send]);
  return { initialDoodle, canTruncate, upload };
}

/** Saves the name once the typing pauses: the bell can ring with the field still open. */
function useSavedName(name: string, saved: string, send: (action: PitchAction) => void) {
  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  }, [send]);
  useEffect(() => {
    if (name === saved) return undefined;
    const pause = window.setTimeout(() => latestSend.current({ type: "name", name }), NAME_PAUSE_MS);
    return () => window.clearTimeout(pause);
  }, [name, saved]);
}

export function PhoneDraw({ view, room, clock, send, task, timerStartedAt }: PhoneProps & { task: DrawTask }) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const [name, setName] = useState(task.name);
  useSavedName(name.trim(), task.name, send);
  const [startedAt] = useState(timerStartedAt);
  const barRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const size = useFitSquare(padRef, barRef, { min: PAD_MIN, max: PAD_MAX, gap: GAP });
  const [controlsSlot, setControlsSlot] = useState<HTMLElement | null>(null);
  const { initialDoodle, canTruncate, upload } = useUpload(`opg:pitch:${room.code}:${startedAt ?? 0}:${room.you}`, task.strokeCount, send);
  const onChange = useCallback((doodle: Doodle) => upload(doodle, canTruncate), [canTruncate, upload]);
  const finish = () => send({ type: "done", name: name.trim() });
  const squiggle = () => {
    upload(emptyDoodle(), true);
    upload(SQUIGGLE_DOODLE, true);
    finish();
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: GAP, flex: "1 1 0", minHeight: 0 }}>
      <StickyNote tilt={-0.6} style={{ flexShrink: 0, padding: "10px 14px" }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: "#6B5A00" }}>{format(copy.invent, { name: playerName(room.players, task.problemBy, t.common.someone) })}</div>
        <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2, overflowWrap: "anywhere" }}>{task.problem}</div>
      </StickyNote>
      <div
        // Leaving the field saves the name at once.
        onBlur={() => {
          if (name.trim() !== task.name) send({ type: "name", name: name.trim() });
        }}
        style={{ flexShrink: 0 }}
      >
        <TextInput value={name} onChange={setName} placeholder={copy.nameLabel} maxLength={NAME_MAX_LENGTH} autoComplete="off" />
      </div>
      <div ref={padRef} style={PAD_AREA}>
        <DoodlePad prompt={task.problem} clock={clock} size={size} initialDoodle={initialDoodle} onChange={onChange} controlsSlot={controlsSlot} />
      </div>
      <div ref={barRef} style={BAR}>
        <div ref={setControlsSlot} style={{ display: "contents" }} />
        <div style={{ order: 5, flex: "1 1 100%", display: "flex", gap: 8 }}>
          {view.task?.strokeCount === 0 ? (
            <Button fullWidth variant="secondary" size="md" onClick={squiggle}>{copy.cantDraw}</Button>
          ) : (
            <Button fullWidth size="md" onClick={finish}>{copy.done}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
