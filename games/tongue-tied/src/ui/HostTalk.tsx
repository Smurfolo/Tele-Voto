// The TV while somebody describes: the clock, the count, and the last word once it is off the table.
// The word being described is never here: the team that guesses it is watching.
import { useEffect, useRef } from "react";
import { Avatar, Card, FxIn, Icon, Marker, playerAvatar, playerName, Tape, Timer, useCue, type CueId, type IconName } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import { countOf } from "../cards";
import type { Outcome, PlayedCard } from "../state";
import { otherTeam } from "../teams";
import { OUTCOME_COLORS, OUTCOME_ICONS, teamName } from "./common";
import type { HostProps } from "./Host";

const CUES = { guessed: "pop", slip: "buzzer", pass: "whoosh", bell: "whoosh" } satisfies Record<Outcome, CueId>;

/** A sound for each card as it leaves the table. A TV that opens halfway through plays none. */
function usePlayedCue(played: readonly PlayedCard[]): void {
  const play = useCue();
  const heard = useRef(played.length);
  const latest = played.at(-1)?.outcome;
  const count = played.length;
  useEffect(() => {
    if (count > heard.current && latest !== undefined) play(CUES[latest]);
    heard.current = count;
  }, [count, latest, play]);
}

function Counter({ icon, color, label, count }: { icon: IconName; color: string; label: string; count: number }) {
  return (
    <Card variant="M" style={{ flex: "1 1 0", minWidth: 0, padding: "18px 28px", display: "flex", alignItems: "center", gap: 22 }}>
      <Icon name={icon} size={64} color={color} />
      <div style={{ flexGrow: 1, fontSize: 36, fontWeight: 700 }}>{label}</div>
      <Marker size={84} style={{ lineHeight: 1 }}>{count}</Marker>
    </Card>
  );
}

function LastWord({ played }: { played: readonly PlayedCard[] }) {
  const { t } = useLocale();
  const last = played.at(-1);
  return (
    <div style={{ minHeight: 110, display: "flex", alignItems: "center", justifyContent: "center", gap: 24, fontSize: 38, fontWeight: 700 }}>
      {last === undefined ? (
        t.tongueTied.noWordYet
      ) : (
        <>
          <div style={{ color: "var(--opg-ink-secondary)" }}>{t.tongueTied.lastWord}</div>
          <FxIn key={played.length} live preset="pop" style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <Marker size={64}>{last.word}</Marker>
            <Icon name={OUTCOME_ICONS[last.outcome]} size={60} color={OUTCOME_COLORS[last.outcome]} title={t.tongueTied.outcomes[last.outcome]} />
          </FxIn>
        </>
      )}
    </div>
  );
}

export function HostTalk({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const copy = t.tongueTied;
  const { played, speakerId, team } = view;
  usePlayedCue(played);
  const name = playerName(room.players, speakerId, t.common.someone);
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 44 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 64 }}>
        <Card tilt={-0.6} style={{ flex: "1 1 0", minWidth: 0, padding: "44px 48px", display: "flex", alignItems: "center", gap: 40 }}>
          <Tape left={72} top={-28} width={240} height={54} />
          <Avatar id={playerAvatar(room.players, speakerId)} size={210} />
          <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <Marker size={68} level={1} style={{ lineHeight: 1.15, overflowWrap: "anywhere" }}>{format(copy.describes, { name })}</Marker>
            <div style={{ fontSize: 40, fontWeight: 700 }}>{format(copy.guessing, { team: teamName(t, team) })}</div>
            <div style={{ fontSize: 34, color: "var(--opg-ink-secondary)" }}>{format(copy.listening, { team: teamName(t, otherTeam(team)) })}</div>
          </div>
        </Card>
        <Timer deadline={deadline} clock={clock} size={290} startedAt={timerStartedAt} ticks />
      </div>
      <LastWord played={played} />
      <div style={{ display: "flex", gap: 28 }}>
        <Counter icon={OUTCOME_ICONS.guessed} color={OUTCOME_COLORS.guessed} label={copy.outcomes.guessed} count={countOf(played, "guessed")} />
        <Counter icon={OUTCOME_ICONS.slip} color={OUTCOME_COLORS.slip} label={copy.outcomes.slip} count={countOf(played, "slip")} />
        <Counter icon={OUTCOME_ICONS.pass} color={OUTCOME_COLORS.pass} label={copy.passesLeft} count={view.passesLeft} />
      </div>
    </div>
  );
}
