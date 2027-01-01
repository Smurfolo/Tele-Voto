// Tongue Tied on a phone: the card for whoever speaks and for the team that listens, and nothing
// that gives it away for whoever has to guess it. With no TV in the room it carries the stage too.
import type { ComponentProps } from "react";
import { Button, Card, fitTextSize, formatPoints, Icon, Marker, MomentCard, PhaseEnter, phoneRoomCode, PhoneScreen, PhoneStrip, playerAvatar, playerName, Timer, type GameUi } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { TongueAction, TongueHostView, TonguePlayerView } from "../state";
import { TEAM_LOOKS, teamName, turnOf } from "./common";
import { StageLastWord, StageTally, StageTeams, StageWords, useStageBuzz } from "./Stage";
import { LISTENER_SETTLE_MS, SPEAKER_SETTLE_MS, useSettled } from "./useSettled";

export type PhoneProps = ComponentProps<GameUi<TongueHostView, TonguePlayerView, TongueAction>["Phone"]>;
type SceneProps = Pick<PhoneProps, "view" | "room" | "send" | "stage">;

/** The word has to fit the narrowest phone, less the card's own edges. */
const WORD_WIDTH = 270;

function useSpeakerName({ view, room }: Pick<PhoneProps, "view" | "room">): string {
  const { t } = useLocale();
  return playerName(room.players, view.speakerId, t.common.someone);
}

function Detail({ children }: { children: string }) {
  return <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.35 }}>{children}</div>;
}

function ReadyCard({ view, room, send }: SceneProps) {
  const { t } = useLocale();
  const copy = t.tongueTied;
  const name = useSpeakerName({ view, room });
  const background = TEAM_LOOKS[view.myTeam].background;
  if (view.role === "speaker") {
    return (
      <>
        <MomentCard background={background} avatar={playerAvatar(room.players, room.you)}>
          <Marker size={40} level={1}>{copy.yourTurn}</Marker>
          <Detail>{format(copy.yourTurnDetail, { team: teamName(t, view.myTeam) })}</Detail>
        </MomentCard>
        <Button fullWidth size="xl" onClick={() => send({ type: "start", turn: view.turnNumber - 1 })}>{copy.start}</Button>
      </>
    );
  }
  const isGuesser = view.role === "guesser";
  return (
    <MomentCard background={background} avatar={playerAvatar(room.players, view.speakerId)}>
      <Marker size={36} level={1}>{isGuesser ? copy.getReady : copy.listen}</Marker>
      <Detail>{format(isGuesser ? copy.getReadyDetail : copy.listenDetail, { name })}</Detail>
    </MomentCard>
  );
}

function Ready(props: SceneProps) {
  const { stage, room } = props;
  return (
    <>
      <ReadyCard {...props} />
      {stage === null ? null : <StageTeams stage={stage} players={room.players} />}
    </>
  );
}

function ForbiddenCard({ card }: { card: NonNullable<TonguePlayerView["card"]> }) {
  const { t } = useLocale();
  return (
    <Card variant="M" style={{ padding: "14px 16px 16px", textAlign: "center" }}>
      <Marker size={fitTextSize(card.word, { max: 42, min: 24, widthPx: WORD_WIDTH })} level={1} style={{ lineHeight: 1.15, overflowWrap: "anywhere" }}>{card.word}</Marker>
      <div style={{ marginTop: 10, paddingTop: 10, borderTop: "3px dashed var(--opg-muted)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 17, fontWeight: 700, color: "var(--opg-marker-text)" }}>
        <Icon name="hush" size={22} />
        {t.tongueTied.doNotSay}
      </div>
      <ul style={{ margin: "6px 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4, fontSize: 22, fontWeight: 700, lineHeight: 1.25, overflowWrap: "anywhere" }}>
        {card.forbidden.map((word) => <li key={word}>{word}</li>)}
      </ul>
    </Card>
  );
}

/** For whoever guesses: nothing of the card, but with no TV also who to listen to and how it is going. */
function Guessing({ view, room, stage }: SceneProps) {
  const { t } = useLocale();
  const copy = t.tongueTied;
  const name = useSpeakerName({ view, room });
  return (
    <MomentCard background={TEAM_LOOKS[view.myTeam].background} avatar={stage === null ? null : playerAvatar(room.players, view.speakerId)}>
      <Marker size={52} level={1}>{copy.guessNow}</Marker>
      <Detail>{stage === null ? copy.guessNowDetail : format(copy.describes, { name })}</Detail>
      {stage === null ? null : <StageTally stage={stage} />}
      {stage === null ? null : <StageLastWord stage={stage} />}
    </MomentCard>
  );
}

function Talk(props: SceneProps) {
  const { view, stage, send } = props;
  const { t } = useLocale();
  const copy = t.tongueTied;
  const at = { turn: view.turnNumber - 1, card: view.played.length };
  const isSettled = useSettled(`${at.turn}:${at.card}`, view.role === "listener" ? LISTENER_SETTLE_MS : SPEAKER_SETTLE_MS);
  if (view.card === null) return <Guessing {...props} />;
  const tally = stage === null ? null : <StageTally stage={stage} />;
  if (view.role === "listener") {
    return (
      <>
        <ForbiddenCard card={view.card} />
        <Button fullWidth size="xl" variant="danger" disabled={!isSettled} style={{ minHeight: 96, fontSize: 26 }} onClick={() => send({ type: "slip", ...at })}>
          <Icon name="hush" size={34} />
          {copy.caught}
        </Button>
        {tally}
      </>
    );
  }
  return (
    <>
      <ForbiddenCard card={view.card} />
      <Button fullWidth size="xl" disabled={!isSettled} style={{ minHeight: 84, fontSize: 26 }} onClick={() => send({ type: "guessed", ...at })}>
        <Icon name="check" size={34} />
        {copy.guessedIt}
      </Button>
      <Button fullWidth variant="secondary" disabled={!isSettled || view.passesLeft === 0} onClick={() => send({ type: "pass", ...at })}>
        {format(copy.pass, { count: view.passesLeft })}
      </Button>
      {tally}
    </>
  );
}

function MyPoints({ view }: Pick<SceneProps, "view">) {
  const { t } = useLocale();
  const copy = t.tongueTied;
  const { myTeam, teams } = view;
  const points = view.myPoints ?? 0;
  const team = teamName(t, myTeam);
  return (
    <MomentCard background={points > 0 ? "var(--opg-highlight-soft)" : undefined}>
      <div><Icon name={TEAM_LOOKS[myTeam].icon} size={90} fill={TEAM_LOOKS[myTeam].background} /></div>
      <Marker size={48} level={1}>{points > 0 ? format(t.duel.points, { points: formatPoints(points) }) : copy.noPoints}</Marker>
      <Detail>{format(copy.forYourTeam, { team })}</Detail>
      <div style={{ fontSize: 18 }}>
        {teams.map(({ score }, at) => (
          <div key={at === 0 ? "first" : "second"}>{format(copy.teamTotal, { team: teamName(t, at === 0 ? 0 : 1), points: formatPoints(score) })}</div>
        ))}
      </div>
    </MomentCard>
  );
}

/** The same news in one line, on top of a stage that says the rest. */
function StagePoints({ view }: Pick<SceneProps, "view">) {
  const { t } = useLocale();
  const points = view.myPoints ?? 0;
  return (
    <Card variant="L" background={points > 0 ? "var(--opg-highlight-soft)" : undefined} style={{ padding: "14px 16px", textAlign: "center" }}>
      <Marker size={38} level={1}>{points > 0 ? format(t.duel.points, { points: formatPoints(points) }) : t.tongueTied.noPoints}</Marker>
      <Detail>{format(t.tongueTied.forYourTeam, { team: teamName(t, view.myTeam) })}</Detail>
    </Card>
  );
}

/** With no TV the words and the teams follow: the points shrink to make room. */
function Recap({ view, room, stage }: SceneProps) {
  if (stage === null) return <MyPoints view={view} />;
  return (
    <>
      <StagePoints view={view} />
      <StageTeams stage={stage} players={room.players} />
      <StageWords stage={stage} />
    </>
  );
}

const SCENES = { ready: Ready, talk: Talk, recap: Recap };

export function Phone({ view, room, deadline, clock, send, stage }: PhoneProps) {
  const { t } = useLocale();
  useStageBuzz(stage);
  const Scene = SCENES[view.phase];
  return (
    <PhoneScreen roomCode={phoneRoomCode(room)}>
      <PhoneStrip gameName={t.tongueTied.title} progress={`${turnOf(t, view)} · ${teamName(t, view.myTeam)}`} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.turnNumber}:${view.phase}:${view.speakerId}`}>
        <Scene view={view} room={room} send={send} stage={stage} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
