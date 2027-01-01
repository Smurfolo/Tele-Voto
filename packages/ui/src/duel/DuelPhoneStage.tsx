// What the TV says about a duel, at phone size: only for a room with no shared screen.
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import type { DuelReveal, DuelSide, DuelView } from "@opg/sdk";
import { format, pickPluralByCount, useLocale } from "@opg/i18n";
import { Avatar } from "../Avatar";
import { formatPoints } from "../fx/count-up";
import { FxIn } from "../fx/FxIn";
import { Icon } from "../Icon";
import { Crown } from "../marks";
import { Card, Marker } from "../primitives";
import type { DuelMoment } from "./beats";
import { playerAvatar, playerName, playerNames } from "./people";

const SIDE_IDS: readonly DuelSide[] = [0, 1];

interface PeopleProps {
  players: readonly PlayerSummary[];
}

interface RevealedProps extends PeopleProps {
  duel: DuelView;
  reveal: DuelReveal;
  side: DuelSide;
}

function Voters({ reveal, side, players }: Omit<RevealedProps, "duel">) {
  const { t } = useLocale();
  const ids = reveal.voterIds[side];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 17, fontWeight: 700 }}>
      {ids.map((id) => (
        <Avatar key={id} id={playerAvatar(players, id)} size={30} alt={format(t.kit.playerAvatarAlt, { name: playerName(players, id, t.common.someone) })} />
      ))}
      <div>{format(pickPluralByCount(ids.length, t.duel.votes), { count: ids.length })}</div>
    </div>
  );
}

function Author({ duel, reveal, side, players, live }: RevealedProps & { live: boolean }) {
  const { t } = useLocale();
  const id = reveal.authorIds[side];
  return (
    <FxIn live={live} preset="pop">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: "4px 8px", fontSize: 19, fontWeight: 700 }}>
        {reveal.winner === side ? <Crown size={34} /> : null}
        <Avatar id={playerAvatar(players, id)} size={34} alt="" />
        <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>{playerName(players, id, t.common.someone)}</div>
        <div style={{ color: "var(--opg-marker-text)" }}>{format(t.duel.points, { points: formatPoints(duel.points?.[id] ?? 0) })}</div>
      </div>
    </FxIn>
  );
}

export interface DuelPhoneSidesProps extends PeopleProps {
  duel: DuelView;
  /** Null while the room votes. */
  moment: DuelMoment | null;
  /** The prompt is the screen's own heading unless something above it already is. */
  promptLevel: 1 | 2;
}

/** The prompt and both answers; then who voted for which, and who wrote them. */
export function DuelPhoneSides({ duel, moment, players, promptLevel }: DuelPhoneSidesProps) {
  const { t } = useLocale();
  const { reveal } = duel;
  const isWinnerOut = moment?.isWinnerOut === true;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Marker size={24} level={promptLevel} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{duel.prompt}</Marker>
      {SIDE_IDS.map((side) => (
        <Card
          key={side}
          variant={side === 0 ? "M" : "Malt"}
          background={isWinnerOut && reveal?.winner === side ? "var(--opg-highlight-soft)" : undefined}
          style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10, textAlign: "center" }}
        >
          <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.25, overflowWrap: "anywhere" }}>{duel.answers[side] ?? t.duel.noAnswer}</div>
          {reveal === null ? null : <Voters reveal={reveal} side={side} players={players} />}
          {reveal !== null && isWinnerOut ? <Author duel={duel} reveal={reveal} side={side} players={players} live={moment.live} /> : null}
        </Card>
      ))}
      {reveal !== null && isWinnerOut && reveal.lenderIds.length > 0 ? (
        <div style={{ fontSize: 17, lineHeight: 1.35, textAlign: "center", overflowWrap: "anywhere" }}>
          {format(t.duel.wordsFrom, { names: playerNames(players, reveal.lenderIds, t.common.someone) })}
        </div>
      ) : null}
    </div>
  );
}

/** How many of the room have voted, in a line. */
export function DuelPhoneVoted({ duel }: { duel: DuelView }) {
  const { t } = useLocale();
  const text = duel.voterCount === 0 ? t.duel.nothingToVote : format(t.duel.votedOfTotal, { voted: duel.votedIds.length, total: duel.voterCount });
  return <div style={{ fontSize: 17, fontWeight: 700, textAlign: "center", color: "var(--opg-ink-secondary)" }}>{text}</div>;
}

export interface PhoneProgressProps extends PeopleProps {
  playerIds: readonly PlayerId[];
  doneIds: readonly PlayerId[];
}

/** Who the room is still waiting for while it writes: a tick on everyone who is done. */
export function PhoneProgress({ playerIds, doneIds, players }: PhoneProgressProps) {
  const { t } = useLocale();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <div style={{ fontSize: 17, fontWeight: 700 }}>{format(t.duel.doneOfTotal, { done: doneIds.length, total: playerIds.length })}</div>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 5 }}>
        {playerIds.map((id) => {
          const isDone = doneIds.includes(id);
          const name = playerName(players, id, t.common.someone);
          return (
            <li key={id} style={{ position: "relative", padding: 3, borderRadius: "50%", border: isDone ? "3px solid var(--opg-done)" : "3px dashed var(--opg-muted)" }}>
              <Avatar id={playerAvatar(players, id)} size={24} alt={`${name}: ${isDone ? t.duel.ready : t.duel.busy}`} />
              {isDone ? (
                <div style={{ position: "absolute", right: -6, bottom: -6, display: "flex", background: "var(--opg-card)", borderRadius: "50%" }}>
                  <Icon name="check" size={18} color="var(--opg-done)" />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
