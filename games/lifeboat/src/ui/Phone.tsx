// Lifeboat on a phone: tap an option, fight the water if you are in it, and see where you stand.
import type { ComponentProps } from "react";
import { formatPoints, Icon, Marker, MomentCard, PhaseEnter, PhoneScreen, PhoneStrip, playerAvatar, PRESSABLE_CLASS, Timer, type GameUi } from "@opg/ui";
import { format, pickPluralByCount, useLocale, type Dictionary } from "@opg/i18n";
import type { LifeboatAction, LifeboatHostView, LifeboatPlayerView } from "../state";
import { progressOf } from "./common";
import { WATER } from "./Crew";
import { PhoneChallenge } from "./PhoneChallenge";

export type PhoneProps = ComponentProps<GameUi<LifeboatHostView, LifeboatPlayerView, LifeboatAction>["Phone"]>;

function OptionButton({ text, index, isPick, isLocked, onPick }: { text: string; index: number; isPick: boolean; isLocked: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      className={`opg-reset ${PRESSABLE_CLASS}`}
      disabled={isLocked}
      aria-pressed={isPick}
      onClick={onPick}
      style={{
        width: "100%", minHeight: 66, boxSizing: "border-box", padding: "8px 16px", display: "flex", alignItems: "center", gap: 14,
        background: isPick ? "var(--opg-highlight-soft)" : "var(--opg-card)",
        border: isPick ? "5px solid var(--opg-marker)" : "4px solid var(--opg-ink)",
        borderRadius: index % 2 === 0 ? "var(--opg-radius-m)" : "var(--opg-radius-m-alt)",
        color: "var(--opg-ink)", fontSize: 20, fontWeight: 700, lineHeight: 1.2, textAlign: "start",
      }}
    >
      <Marker size={28}>{"ABCD".charAt(index)}</Marker>
      <span style={{ flex: "1 1 0", minWidth: 0, overflowWrap: "anywhere" }}>{text}</span>
      {isPick ? <Icon name="check" size={26} color="var(--opg-marker)" /> : null}
    </button>
  );
}

function Question({ view, send }: Pick<PhoneProps, "view" | "send">) {
  const { t } = useLocale();
  const { myPick, questionIndex } = view;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.3 }}>{view.prompt}</div>
      {view.options.map((text, option) => (
        <OptionButton key={text} text={text} index={option} isPick={myPick === option} isLocked={myPick !== null} onPick={() => send({ type: "pick", question: questionIndex, option })} />
      ))}
      <div aria-live="polite" style={{ fontSize: 18, fontWeight: 700, textAlign: "center", lineHeight: 1.35 }}>
        {myPick === null ? t.lifeboat.tapAnswer : t.lifeboat.locked}
      </div>
    </div>
  );
}

interface Verdict {
  title: string;
  detail: string;
  isGood: boolean;
}

function whereInRace(t: Dictionary, view: LifeboatPlayerView, me: string): string {
  const copy = t.lifeboat;
  if (view.bites.some(({ prey }) => prey === me)) return copy.youWereBitten;
  if (view.bites.some(({ shark }) => shark === me)) return copy.youBit;
  if (view.sharks.includes(me)) return copy.youChase;
  const count = Math.max(0, view.goal - (view.steps[me] ?? 0));
  return count === 0 ? copy.youMadeIt : format(pickPluralByCount(count, copy.strokesLeft), { count });
}

function whereAmI(t: Dictionary, view: LifeboatPlayerView, me: string): string {
  const copy = t.lifeboat;
  if (view.isRace) return whereInRace(t, view, me);
  if (view.sharks.includes(me)) return copy.youHunt;
  if (view.fallen.includes(me)) return copy.youFell;
  return view.isOverboard ? copy.youSwim : copy.youAreDry;
}

function revealVerdict(t: Dictionary, view: LifeboatPlayerView, me: string): Verdict {
  const isGood = view.myPick !== null && view.myPick === view.correct;
  const missed = view.myPick === null ? t.lifeboat.noPick : t.lifeboat.wrong;
  return { title: isGood ? t.lifeboat.right : missed, detail: whereAmI(t, view, me), isGood };
}

function rescueVerdict(t: Dictionary, view: LifeboatPlayerView, me: string): Verdict {
  const isGood = view.rescued.includes(me);
  if (isGood) return { title: t.lifeboat.backAboard, detail: t.lifeboat.youClimbed, isGood };
  if (view.turned.includes(me)) return { title: t.lifeboat.youAreShark, detail: t.lifeboat.youHunt, isGood };
  if (view.saboteurs.includes(me)) return { title: t.lifeboat.sabotageWorked, detail: t.lifeboat.sabotageDetail, isGood: true };
  if (view.isOverboard) return { title: t.lifeboat.staysIn, detail: t.lifeboat.youSwim, isGood };
  if (view.sharks.includes(me)) return { title: t.lifeboat.sharkTitle, detail: t.lifeboat.youHunt, isGood };
  return { title: t.lifeboat.dryTitle, detail: t.lifeboat.youAreDry, isGood };
}

function boatVerdict(t: Dictionary, view: LifeboatPlayerView, me: string): Verdict {
  const isGood = view.saved.includes(me);
  return { title: isGood ? t.lifeboat.saved : t.lifeboat.swimsHome, detail: isGood ? t.lifeboat.youMadeIt : t.lifeboat.youMissedIt, isGood };
}

const VERDICTS = { reveal: revealVerdict, rescue: rescueVerdict, boat: boatVerdict };

/** Yellow for good news, sea blue for anyone in the water, plain for the rest. */
function outcomeColor(isGood: boolean, isInWater: boolean): string | undefined {
  if (isGood) return "var(--opg-highlight-soft)";
  return isInWater ? WATER : undefined;
}

function Outcome({ view, phase, room }: { view: LifeboatPlayerView; phase: keyof typeof VERDICTS; room: PhoneProps["room"] }) {
  const { t } = useLocale();
  const me = room.you;
  const { title, detail, isGood } = VERDICTS[phase](t, view, me);
  const answer = phase === "reveal" && view.correct !== null ? view.options[view.correct] : undefined;
  const points = view.myPoints ?? 0;
  return (
    <MomentCard background={outcomeColor(isGood, view.isOverboard || view.sharks.includes(me))} avatar={playerAvatar(room.players, me)}>
      <Marker size={40} level={1} style={{ maxWidth: "100%", overflowWrap: "anywhere" }}>{title}</Marker>
      {answer === undefined ? null : <div style={{ maxWidth: "100%", fontSize: 22, fontWeight: 700, overflowWrap: "anywhere" }}>{format(t.lifeboat.itWas, { answer })}</div>}
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{detail}</div>
      {points > 0 ? <div style={{ fontSize: 34, fontWeight: 700, color: "var(--opg-marker-text)" }}>{format(t.duel.points, { points: formatPoints(points) })}</div> : null}
    </MomentCard>
  );
}

function Scene({ view, room, send }: PhoneProps) {
  if (view.phase === "question") return <Question view={view} send={send} />;
  if (view.phase === "challenge") return <PhoneChallenge view={view} send={send} />;
  return <Outcome view={view} phase={view.phase} room={room} />;
}

export function Phone(props: PhoneProps) {
  const { t } = useLocale();
  const { view, deadline, clock } = props;
  return (
    <PhoneScreen>
      <PhoneStrip gameName={t.lifeboat.title} progress={progressOf(t, view)} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.questionIndex}:${view.phase}`}>
        <Scene {...props} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
