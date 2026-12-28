// Building an answer out of tiles: tap a word to add it, tap it in the sentence to put it back.
import { useRef, useState, type CSSProperties } from "react";
import { Button, Card, Marker, PINNED_BAR_STYLE, PRESSABLE_CLASS, usePinnedBarScrollPadding } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { COMPOSED_MAX_LENGTH, MAX_TILES, type ComposeTask } from "../state";
import { sentenceOf } from "../tiles";

const TILE: CSSProperties = {
  minHeight: 46,
  minWidth: 46,
  padding: "0 12px",
  background: "var(--opg-card)",
  border: "3px solid var(--opg-ink)",
  borderRadius: "var(--opg-radius-button)",
  color: "var(--opg-ink)",
  fontSize: 18,
  fontWeight: 700,
};
/** A fieldset without the browser's own frame around it. */
const GROUP: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0, margin: 0, padding: 0, border: "none" };

export interface ComposerProps {
  task: ComposeTask;
  number: number;
  count: number;
  onSend: (tiles: number[]) => void;
}

function Sentence({ words, picks, onDrop }: { words: readonly string[]; picks: readonly number[]; onDrop: (pick: number) => void }) {
  const { t } = useLocale();
  return (
    <fieldset
      aria-label={t.stolenWords.yourAnswer}
      style={{ ...GROUP, minHeight: 66, padding: 8, alignItems: "center", alignContent: "center", background: "var(--opg-highlight-soft)", border: "3px dashed var(--opg-ink)", borderRadius: "var(--opg-radius-m)" }}
    >
      {picks.length === 0 ? <div style={{ fontSize: 17, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{t.stolenWords.tapWords}</div> : null}
      {picks.map((pick) => (
        <button key={pick} type="button" className={`opg-reset ${PRESSABLE_CLASS}`} style={TILE} onClick={() => onDrop(pick)}>
          {words[pick]}
        </button>
      ))}
    </fieldset>
  );
}

export function Composer({ task, number, count, onSend }: ComposerProps) {
  const { t } = useLocale();
  const copy = t.stolenWords;
  const { words } = task;
  const [picks, setPicks] = useState<readonly number[]>([]);
  const barRef = useRef<HTMLDivElement>(null);
  usePinnedBarScrollPadding(true, barRef);
  const textOf = (tiles: readonly number[]) => sentenceOf(tiles.map((pick) => words[pick] ?? ""));
  const fits = (pick: number) => picks.length < MAX_TILES && textOf([...picks, pick]).length <= COMPOSED_MAX_LENGTH;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Card variant="M" tilt={-0.6} style={{ padding: "16px 18px 14px" }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{format(copy.questionOf, { number, count })}</div>
        <Marker size={24} level={1} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{task.prompt}</Marker>
      </Card>
      <Sentence words={words} picks={picks} onDrop={(pick) => setPicks(picks.filter((each) => each !== pick))} />
      <fieldset aria-label={copy.wordsToSteal} style={GROUP}>
        {words.map((word, index) =>
          picks.includes(index) ? null : (
            <button
              key={word}
              type="button"
              className={`opg-reset ${PRESSABLE_CLASS}`}
              style={TILE}
              disabled={!fits(index)}
              onClick={() => setPicks([...picks, index])}
            >
              {word}
            </button>
          ),
        )}
      </fieldset>
      <div ref={barRef} style={{ ...PINNED_BAR_STYLE, display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Button variant="secondary" disabled={picks.length === 0} onClick={() => setPicks([])}>{copy.clear}</Button>
        <div style={{ flex: 1 }}>
          <Button fullWidth disabled={picks.length === 0} onClick={() => onSend([...picks])}>{copy.send}</Button>
        </div>
      </div>
    </div>
  );
}
