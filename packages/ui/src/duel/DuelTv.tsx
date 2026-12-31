// The TV's half of a duel: the prompt, the two answers side by side, then the votes, the winner
// and who wrote what.
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import type { DuelReveal, DuelSide, DuelView } from "@opg/sdk";
import { format, pickPluralByCount, useLocale } from "@opg/i18n";
import type { Dictionary } from "@opg/i18n";
import { Avatar } from "../Avatar";
import { useCue, useMusic } from "../audio/SoundProvider";
import { formatPoints } from "../fx/count-up";
import { FxIn } from "../fx/FxIn";
import type { ServerClock } from "../game-ui";
import { Card, Marker, Stamp, Tape } from "../primitives";
import { Timer } from "../Timer";
import { useDuelMoment } from "./beats";
import type { DuelMoment } from "./beats";
import { playerAvatar, playerName, playerNames } from "./people";

export interface DuelTvProps {
  duel: DuelView;
  players: PlayerSummary[];
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
}

const COLUMN: CSSProperties = { flexGrow: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 40 };
const ROW: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 56 };
const SIDES: CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 48, alignItems: "stretch" };
const CENTERED: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" };
const SECONDARY: CSSProperties = { fontSize: 32, fontWeight: 700, color: "var(--opg-ink-secondary)", textAlign: "center" };

const SIDE_IDS: readonly DuelSide[] = [0, 1];
const LONG_ANSWER = 60;

/** `fill` is for a row, where it takes the width beside the timer; in a column it is as tall as its words. */
function PromptCard({ prompt, fill = false }: { prompt: string; fill?: boolean }) {
  return (
    <Card tilt={-0.6} style={{ flex: fill ? "1 1 0" : "0 0 auto", minWidth: 0, padding: "40px 48px 34px" }}>
      <Tape left={72} top={-28} width={240} height={54} />
      <Marker size={prompt.length > LONG_ANSWER ? 48 : 60} level={1} style={{ lineHeight: 1.2 }}>{prompt}</Marker>
    </Card>
  );
}

/** Big enough to read across a room, and small enough for the longest answer. */
function answerSize(answer: string): number {
  return answer.length > LONG_ANSWER ? 44 : 54;
}

/** `stampRoom` keeps the bottom edge clear of words, for the stamp that may land there. */
function AnswerCard({ duel, side, isWinner, stampRoom = false }: { duel: DuelView; side: DuelSide; isWinner: boolean; stampRoom?: boolean }) {
  const { t } = useLocale();
  const written = duel.answers[side];
  const answer = written ?? t.duel.noAnswer;
  return (
    <Card
      variant={side === 0 ? "M" : "Malt"}
      tilt={side === 0 ? -0.8 : 0.8}
      background={isWinner ? "var(--opg-highlight)" : undefined}
      style={{ flexGrow: 1, minHeight: 270, padding: stampRoom ? "28px 40px 62px" : "32px 40px", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <div
        style={{
          fontSize: answerSize(answer),
          fontWeight: 700,
          lineHeight: 1.2,
          textAlign: "center",
          overflowWrap: "anywhere",
          minWidth: 0,
          color: written === null ? "var(--opg-ink-secondary)" : undefined,
        }}
      >
        {answer}
      </div>
    </Card>
  );
}

function VoterRow({ ids, players, t }: { ids: readonly PlayerId[]; players: PlayerSummary[]; t: Dictionary }) {
  return (
    <div style={{ ...CENTERED, minHeight: 84 }}>
      {ids.map((id) => (
        <Avatar key={id} id={playerAvatar(players, id)} size={76} alt={format(t.kit.playerAvatarAlt, { name: playerName(players, id, t.common.someone) })} />
      ))}
      <div style={{ fontSize: 32, fontWeight: 700 }}>{format(pickPluralByCount(ids.length, t.duel.votes), { count: ids.length })}</div>
    </div>
  );
}

function AuthorLine({ duel, reveal, side, players, live }: { duel: DuelView; reveal: DuelReveal; side: DuelSide; players: PlayerSummary[]; live: boolean }) {
  const { t } = useLocale();
  const id = reveal.authorIds[side];
  const name = playerName(players, id, t.common.someone);
  return (
    <FxIn live={live} preset="pop">
      <div style={CENTERED}>
        <Avatar id={playerAvatar(players, id)} size={72} alt={format(t.kit.playerAvatarAlt, { name })} />
        <div style={{ fontSize: 40, fontWeight: 700 }}>{name}</div>
        <div style={{ fontSize: 36, fontWeight: 700, color: "var(--opg-marker-text)" }}>
          {format(t.duel.points, { points: formatPoints(duel.points?.[id] ?? 0) })}
        </div>
      </div>
    </FxIn>
  );
}

/** What the reveal comes down to, in a line. */
export function duelVerdict(t: Dictionary, reveal: DuelReveal, players: readonly PlayerSummary[]): string {
  const winnerId = reveal.winner === null ? "" : reveal.authorIds[reveal.winner];
  const name = playerName(players, winnerId, t.common.someone);
  const verdicts = {
    won: reveal.sweep ? t.duel.sweep : format(t.duel.won, { name }),
    tie: t.duel.tie,
    walkover: format(t.duel.walkover, { name }),
    "no-votes": t.duel.noVotes,
  } satisfies Record<DuelReveal["outcome"], string>;
  return verdicts[reveal.outcome];
}

function Verdict({ reveal, players, moment }: { reveal: DuelReveal; players: PlayerSummary[]; moment: DuelMoment }) {
  const { t } = useLocale();
  const play = useCue();
  const { isWinnerOut, live } = moment;
  useEffect(() => {
    if (live) play("slam");
  }, [live, play]);
  if (!isWinnerOut) return <div style={{ ...SECONDARY, minHeight: 124 }}>{t.duel.votesAreIn}</div>;
  return (
    <div style={{ minHeight: 124, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      {/* A winner's stamp is on the winning card. */}
      {reveal.winner === null ? (
        <FxIn live={live} preset="pop">
          <Stamp size={52} tilt={-2}>{duelVerdict(t, reveal, players)}</Stamp>
        </FxIn>
      ) : null}
      {reveal.lenderIds.length === 0 ? null : (
        <div style={SECONDARY}>{format(t.duel.wordsFrom, { names: playerNames(players, reveal.lenderIds, t.common.someone) })}</div>
      )}
    </div>
  );
}

/** How far the winner's stamp hangs below its card; both cards keep the room, so nothing moves. */
const STAMP_OVERHANG = 34;

/** Stamped across the bottom edge of the winning card, clear of the words on it. */
function WinnerStamp({ live, children }: { live: boolean; children: string }) {
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: -STAMP_OVERHANG, display: "flex", justifyContent: "center" }}>
      <FxIn live={live} preset="slam">
        <Stamp size={48} tilt={-2} style={{ background: "var(--opg-card)" }}>{children}</Stamp>
      </FxIn>
    </div>
  );
}

function RevealSide({ duel, reveal, side, players, moment }: { duel: DuelView; reveal: DuelReveal; side: DuelSide; players: PlayerSummary[]; moment: DuelMoment }) {
  const { t } = useLocale();
  const { isWinnerOut, live } = moment;
  const isWinner = isWinnerOut && reveal.winner === side;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ position: "relative", flexGrow: 1, display: "flex", flexDirection: "column", marginBottom: STAMP_OVERHANG }}>
        <AnswerCard duel={duel} side={side} isWinner={isWinner} stampRoom />
        {isWinner ? <WinnerStamp live={live}>{duelVerdict(t, reveal, players)}</WinnerStamp> : null}
      </div>
      <VoterRow ids={reveal.voterIds[side]} players={players} t={t} />
      <div style={{ minHeight: 76 }}>
        {isWinnerOut ? <AuthorLine duel={duel} reveal={reveal} side={side} players={players} live={live} /> : null}
      </div>
    </div>
  );
}

/** The two answers with their votes, then the winner and the authors. */
export function DuelTvReveal({ duel, players, deadline, timerStartedAt, clock }: DuelTvProps) {
  const moment = useDuelMoment({ deadline, timerStartedAt, clock });
  const { reveal } = duel;
  if (reveal === null) return null;
  return (
    <div style={{ ...COLUMN, gap: 28 }}>
      <PromptCard prompt={duel.prompt} />
      <div style={SIDES}>
        {SIDE_IDS.map((side) => (
          <RevealSide key={side} duel={duel} reveal={reveal} side={side} players={players} moment={moment} />
        ))}
      </div>
      <Verdict reveal={reveal} players={players} moment={moment} />
    </div>
  );
}

/** The two answers, no names, while the room votes. */
export function DuelTvVote({ duel, deadline, timerStartedAt, clock }: DuelTvProps) {
  const { t } = useLocale();
  const voted = duel.votedIds.length;
  const before = useRef(voted);
  const play = useCue();
  useMusic("tension");
  useEffect(() => {
    if (voted > before.current) play("pop");
    before.current = voted;
  }, [play, voted]);
  return (
    <div style={COLUMN}>
      <div style={ROW}>
        <PromptCard prompt={duel.prompt} fill />
        <Timer deadline={deadline} clock={clock} size={170} startedAt={timerStartedAt} ticks />
      </div>
      <div style={SIDES}>
        {SIDE_IDS.map((side) => (
          <AnswerCard key={side} duel={duel} side={side} isWinner={false} />
        ))}
      </div>
      <div style={SECONDARY}>
        {duel.voterCount === 0 ? t.duel.nothingToVote : `${t.duel.whichIsBest} ${format(t.duel.votedOfTotal, { voted, total: duel.voterCount })}`}
      </div>
    </div>
  );
}
