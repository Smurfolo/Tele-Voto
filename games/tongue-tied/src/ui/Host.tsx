// The TV for Tongue Tied: who speaks next, the turn itself, and what came of it.
import type { ComponentProps, ReactNode } from "react";
import { Card, Marker, PhaseEnter, playerName, Tape, Timer, TvHeader, useMusic, type GameUi } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { TongueAction, TongueHostView, TonguePhase, TonguePlayerView } from "../state";
import { otherTeam } from "../teams";
import { teamName, turnOf } from "./common";
import { HostRecap } from "./HostRecap";
import { HostTalk } from "./HostTalk";
import { TeamPanel } from "./TeamPanel";

export type HostProps = ComponentProps<GameUi<TongueHostView, TonguePlayerView, TongueAction>["Host"]>;

function HostReady({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const { team, teams, speakerId } = view;
  // Only between turns: nobody should have to talk over it.
  useMusic("tension");
  const name = playerName(room.players, speakerId, t.common.someone);
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 56 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 64 }}>
        <Card tilt={-0.6} style={{ flex: "1 1 0", minWidth: 0, padding: "44px 48px 38px" }}>
          <Tape left={72} top={-28} width={240} height={54} />
          <Marker size={72} level={1} style={{ lineHeight: 1.2, overflowWrap: "anywhere" }}>{format(t.tongueTied.upNext, { name })}</Marker>
          <div style={{ marginTop: 12, fontSize: 36, lineHeight: 1.3 }}>
            {format(t.tongueTied.upNextDetail, { team: teamName(t, team), others: teamName(t, otherTeam(team)) })}
          </div>
        </Card>
        <Timer deadline={deadline} clock={clock} size={170} startedAt={timerStartedAt} />
      </div>
      <div style={{ display: "flex", gap: 40, alignItems: "stretch" }}>
        <TeamPanel team={0} view={teams[0]} players={room.players} speakerId={speakerId} />
        <TeamPanel team={1} view={teams[1]} players={room.players} speakerId={speakerId} />
      </div>
    </div>
  );
}

const PHASES = { ready: HostReady, talk: HostTalk, recap: HostRecap } satisfies Record<TonguePhase, (props: HostProps) => ReactNode>;

export function Host(props: HostProps) {
  const { t } = useLocale();
  const { view, room } = props;
  const Phase = PHASES[view.phase];
  return (
    <div style={{ height: "100%", padding: "44px 72px 40px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 28, overflow: "hidden" }}>
      <TvHeader variant="game" gameName={t.tongueTied.title} progress={turnOf(t, view)} roomCode={room.code} />
      <PhaseEnter phaseKey={`${view.turnNumber}:${view.phase}:${view.speakerId}`}>
        <Phase {...props} />
      </PhaseEnter>
    </div>
  );
}
