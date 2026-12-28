// The frame every duelling game's phone shares: the strip, the game's own writing screen, and the
// duel once it is on.
import type { ReactNode } from "react";
import type { DuelView, DuelVote, MyDuel } from "@opg/sdk";
import type { PlayerRoomView } from "@opg/protocol";
import { PhoneStrip } from "../chrome";
import type { ServerClock } from "../game-ui";
import { PhoneScreen } from "../layout";
import { PhaseEnter } from "../motion";
import { Timer } from "../Timer";
import { DuelPhoneReveal, DuelPhoneVote } from "./DuelPhone";
import { duelFinalRounds, useDuelProgress, type DuelRound } from "./DuelStage";

export interface DuelPhoneFrameProps {
  gameName: string;
  view: DuelRound & { phase: string; duel: DuelView | null; mine: MyDuel | null };
  room: PlayerRoomView;
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
  onVote: (vote: DuelVote) => void;
  /** What the phone shows while the room writes. */
  desk: ReactNode;
}

function OnStage({ view, room, deadline, timerStartedAt, clock, onVote, desk }: DuelPhoneFrameProps) {
  const { duel, mine } = view;
  if (duel === null || mine === null) return <>{desk}</>;
  if (duel.reveal === null) return <DuelPhoneVote duel={duel} mine={mine} onVote={onVote} />;
  return <DuelPhoneReveal duel={duel} mine={mine} me={room.you} players={room.players} deadline={deadline} timerStartedAt={timerStartedAt} clock={clock} />;
}

export function DuelPhoneFrame(props: DuelPhoneFrameProps) {
  const { gameName, view, deadline, clock } = props;
  const progress = useDuelProgress(view, view.duel);
  return (
    <PhoneScreen finalRoundsLeft={duelFinalRounds(view)}>
      <PhoneStrip gameName={gameName} progress={progress} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.roundNumber}:${view.phase}:${view.duel?.index ?? ""}`}>
        <OnStage {...props} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
