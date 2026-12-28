// The "?" on a phone and the rules it opens. A provider names the game once; every PhoneStrip inside
// then carries the button, the way it carries the room code. The provider also holds the open rules, so
// a game that moves on to its next screen does not shut them in a reader's face.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { gameBlurb, gameName, gameRules, useLocale } from "@opg/i18n";
import type { GameRules } from "@opg/i18n";
import { Button, Card, Highlight, Marker, PRESSABLE_CLASS } from "./primitives";

const OpenRulesContext = createContext<(() => void) | null>(null);

const DIALOG_STYLE: CSSProperties = {
  position: "fixed",
  inset: 0,
  margin: 0,
  width: "100%",
  height: "100%",
  maxWidth: "none",
  maxHeight: "none",
  border: "none",
  padding: "20px 14px",
  background: "rgba(43,43,43,0.6)",
  overflowY: "auto",
};

const STEP_NUMBER_STYLE: CSSProperties = {
  flex: "none",
  width: 34,
  height: 34,
  borderRadius: "50%",
  border: "3px solid var(--opg-ink)",
  background: "var(--opg-highlight)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 700,
};

function Steps({ rules }: { rules: GameRules }) {
  return (
    <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 }}>
      {[rules.step1, rules.step2, rules.step3].map((step, index) => (
        <li key={step} style={{ display: "flex", gap: 12, fontSize: 18, lineHeight: 1.35 }}>
          <span aria-hidden="true" style={STEP_NUMBER_STYLE}>{index + 1}</span>
          <span style={{ minWidth: 0, paddingTop: 4 }}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

function Note({ title, text }: { title: string; text: string }) {
  return (
    <div style={{ fontSize: 17, lineHeight: 1.35 }}>
      <div style={{ fontWeight: 700 }}>{title}</div>
      <div>{text}</div>
    </div>
  );
}

function RulesDialog({ gameId, rules, onClose }: { gameId: string; rules: GameRules; onClose: () => void }) {
  const { t } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  // Only the modal form covers the game's own pinned bars and keeps taps off what is under it.
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="opg-root" aria-label={t.rules.title} onCancel={onClose} style={DIALOG_STYLE}>
      <Card variant="L" style={{ maxWidth: 440, margin: "0 auto", padding: "20px 18px", display: "flex", flexDirection: "column", gap: 16 }}>
        <Marker size={32} level={1} style={{ overflowWrap: "anywhere" }}>{gameName(t, gameId, "")}</Marker>
        <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.35 }}>{gameBlurb(t, gameId, "")}</div>
        <Highlight style={{ alignSelf: "flex-start", padding: "0 8px" }}>
          <Marker size={24} level={2}>{t.rules.title}</Marker>
        </Highlight>
        <Steps rules={rules} />
        <Note title={t.rules.points} text={rules.points} />
        <Note title={t.rules.tip} text={rules.tip} />
        <Button fullWidth onClick={onClose}>{t.rules.close}</Button>
      </Card>
    </dialog>
  );
}

export interface RulesProviderProps {
  gameId: string;
  /** Opens with the rules showing, for the gallery. */
  startOpen?: boolean;
  children: ReactNode;
}

/** Gives every RulesButton inside the rules of one game. A game with no rules written gets no button. */
export function RulesProvider({ gameId, startOpen = false, children }: RulesProviderProps) {
  const { t } = useLocale();
  const [isOpen, setIsOpen] = useState(startOpen);
  const rules = useMemo(() => gameRules(t, gameId), [t, gameId]);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  return (
    <OpenRulesContext.Provider value={rules ? open : null}>
      {children}
      {rules && isOpen ? <RulesDialog gameId={gameId} rules={rules} onClose={close} /> : null}
    </OpenRulesContext.Provider>
  );
}

const BUTTON_STYLE: CSSProperties = {
  minWidth: 44,
  minHeight: 44,
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  border: "3px solid var(--opg-ink)",
  borderRadius: 22,
  background: "var(--opg-highlight-soft)",
  fontSize: 18,
  fontWeight: 700,
};

/**
 * The "?" that opens the rules. Draws nothing outside a RulesProvider. The round one gives back a little
 * of its height, so a strip one line tall does not grow and push the action under it off a small phone.
 */
export function RulesButton({ withLabel = false }: { withLabel?: boolean }) {
  const { t } = useLocale();
  const open = useContext(OpenRulesContext);
  if (!open) return null;
  return (
    <button
      type="button"
      className={`opg-reset ${PRESSABLE_CLASS}`}
      aria-label={t.rules.title}
      onClick={open}
      style={{ ...BUTTON_STYLE, padding: withLabel ? "4px 16px" : 0, marginBlock: withLabel ? 0 : -6 }}
    >
      <span aria-hidden="true" style={{ fontSize: 24, lineHeight: 1 }}>?</span>
      {withLabel ? <span>{t.rules.title}</span> : null}
    </button>
  );
}
