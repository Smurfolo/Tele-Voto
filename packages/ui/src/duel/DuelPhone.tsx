// A phone's half of a duel: tap the better answer, or sit tight if one of them is yours, then see
// how it went once the TV has said it.
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import type { DuelReveal, DuelSide, DuelView, DuelVote, MyDuel } from "@opg/sdk";
import { format, useLocale } from "@opg/i18n";
import type { Dictionary } from "@opg/i18n";
import { formatPoints } from "../fx/count-up";
import type { ServerClock } from "../game-ui";
import { useBuzz } from "../haptics";
import { Icon } from "../Icon";
import { EyesOnTv } from "../moment/EyesOnTv";
import { Marker, PRESSABLE_CLASS } from "../primitives";
import { MomentCard } from "../waiting/MomentCard";
import { useDuelMoment } from "./beats";
import { duelVerdict } from "./DuelTv";
import { playerAvatar } from "./people";

export interface DuelPhoneProps {
  duel: DuelView;
  mine: MyDuel;
  me: PlayerId;
  players: PlayerSummary[];
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
}

const DETAIL: CSSProperties = { fontSize: 18, lineHeight: 1.35, fontWeight: 700 };
const SIDE_IDS: readonly DuelSide[] = [0, 1];

function AnswerButton({ answer, side, isPick, isLocked, onPick }: { answer: string; side: DuelSide; isPick: boolean; isLocked: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      className={`opg-reset ${PRESSABLE_CLASS}`}
      disabled={isLocked}
      aria-pressed={isPick}
      onClick={onPick}
      style={{
        minHeight: 104,
        width: "100%",
        boxSizing: "border-box",
        padding: "16px 18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        background: isPick ? "var(--opg-highlight-soft)" : "var(--opg-card)",
        border: isPick ? "5px solid var(--opg-marker)" : "4px solid var(--opg-ink)",
        borderRadius: side === 0 ? "var(--opg-radius-m)" : "var(--opg-radius-m-alt)",
        color: "var(--opg-ink)",
        fontSize: 21,
        fontWeight: 700,
        lineHeight: 1.25,
        textAlign: "center",
      }}
    >
      {isPick ? <Icon name="check" size={26} color="var(--opg-marker)" /> : null}
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{answer}</span>
    </button>
  );
}

function MyDuelCard({ duel, side, t }: { duel: DuelView; side: DuelSide; t: Dictionary }) {
  return (
    <MomentCard tilt={-0.6}>
      <Marker size={38} level={1}>{t.duel.yourDuel}</Marker>
      <div style={{ ...DETAIL, fontSize: 24, maxWidth: "100%", overflowWrap: "anywhere" }}>{duel.answers[side] ?? t.duel.noAnswer}</div>
      <div style={{ fontSize: 17, color: "var(--opg-ink-secondary)" }}>{t.duel.keepAStraightFace}</div>
    </MomentCard>
  );
}

export function DuelPhoneVote({ duel, mine, onVote }: Pick<DuelPhoneProps, "duel" | "mine"> & { onVote: (vote: DuelVote) => void }) {
  const { t } = useLocale();
  if (mine.mySide !== null) return <MyDuelCard duel={duel} side={mine.mySide} t={t} />;
  if (duel.voterCount === 0) return <EyesOnTv fill />;
  const isLocked = mine.myVote !== null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Marker size={26} level={1} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{duel.prompt}</Marker>
      {SIDE_IDS.map((side) => (
        <AnswerButton
          key={side}
          answer={duel.answers[side] ?? t.duel.noAnswer}
          side={side}
          isPick={mine.myVote === side}
          isLocked={isLocked}
          onPick={() => onVote({ round: duel.round, duel: duel.index, side })}
        />
      ))}
      <div style={{ ...DETAIL, textAlign: "center" }} aria-live="polite">{isLocked ? t.duel.voteLocked : t.duel.tapToVote}</div>
    </div>
  );
}

/** How the duel went for this player: as its author, or by their vote. */
export function duelHeadline(t: Dictionary, reveal: DuelReveal, mine: MyDuel): string {
  const { mySide, myVote } = mine;
  if (reveal.winner === null) return t.duel.nobodyWon;
  if (mySide !== null) return mySide === reveal.winner ? t.duel.youWon : t.duel.youLost;
  return myVote === reveal.winner ? t.duel.pickedWinner : t.duel.watched;
}

function Result({ duel, reveal, mine, me, players, live }: Omit<DuelPhoneProps, "deadline" | "timerStartedAt" | "clock"> & { reveal: DuelReveal; live: boolean }) {
  const { t } = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  const buzz = useBuzz();
  const won = mine.mySide !== null && mine.mySide === reveal.winner;
  useEffect(() => {
    if (live && won) buzz("award", ref.current);
  }, [buzz, live, won]);
  const points = duel.points?.[me] ?? 0;
  return (
    <div ref={ref} style={{ flexGrow: 1, display: "flex", flexDirection: "column" }}>
      <MomentCard background={won ? "var(--opg-highlight-soft)" : undefined} avatar={playerAvatar(players, me)}>
        <Marker size={40} level={1}>{duelHeadline(t, reveal, mine)}</Marker>
        {/* The winner already knows who won. */}
        {won ? null : <div style={DETAIL}>{duelVerdict(t, reveal, players)}</div>}
        {points > 0 ? (
          <div style={{ fontSize: 34, fontWeight: 700, color: "var(--opg-marker-text)" }}>{format(t.duel.points, { points: formatPoints(points) })}</div>
        ) : null}
      </MomentCard>
    </div>
  );
}

export function DuelPhoneReveal(props: DuelPhoneProps) {
  const { isWinnerOut, live } = useDuelMoment(props);
  const { reveal } = props.duel;
  if (reveal === null || !isWinnerOut) return <EyesOnTv fill />;
  return <Result duel={props.duel} reveal={reveal} mine={props.mine} me={props.me} players={props.players} live={live} />;
}
