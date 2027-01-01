// The frame every duelling game's phone shares: the strip, the game's own writing screen, and the
// duel once it is on.
import type { ReactNode } from "react";
import type { DuelView, DuelVote, MyDuel } from "@opg/sdk";
import type { PlayerId, PlayerRoomView } from "@opg/protocol";
import { PhoneStrip } from "../chrome";
import type { ServerClock } from "../game-ui";
import { PhoneScreen } from "../layout";
import { phoneRoomCode } from "../room-code";
import { PhaseEnter } from "../motion";
import { Timer } from "../Timer";
import { DuelPhoneReveal, DuelPhoneVote } from "./DuelPhone";
import { PhoneProgress } from "./DuelPhoneStage";
import { duelFinalRounds, useDuelProgress, type DuelRound } from "./DuelStage";

export interface DuelPhoneFrameProps {
  gameName: string;
  view: DuelRound & { phase: string; duel: DuelView | null; mine: MyDuel | null };
  room: PlayerRoomView;
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
  onVote: (vote: DuelVote) => void;
  /** The game's host view in a room with no TV, or null beside one. */
  stage: { playerIds: readonly PlayerId[]; doneIds: readonly PlayerId[] } | null;
  /** What the phone shows while the room writes. */
  desk: ReactNode;
}

function OnStage({ view, room, deadline, timerStartedAt, clock, onVote, desk, stage }: DuelPhoneFrameProps) {
  const { duel, mine } = view;
  const { players } = room;
  const isStaged = stage !== null;
  if (duel === null || mine === null) {
    return (
      <>
        {desk}
        {stage === null ? null : <PhoneProgress playerIds={stage.playerIds} doneIds={stage.doneIds} players={players} />}
      </>
    );
  }
  if (duel.reveal === null) return <DuelPhoneVote duel={duel} mine={mine} players={players} isStaged={isStaged} onVote={onVote} />;
  return <DuelPhoneReveal isStaged={isStaged} duel={duel} mine={mine} me={room.you} players={players} deadline={deadline} timerStartedAt={timerStartedAt} clock={clock} />;
}

export function DuelPhoneFrame(props: DuelPhoneFrameProps) {
  const { gameName, view, room, deadline, clock } = props;
  const progress = useDuelProgress(view, view.duel);
  return (
    <PhoneScreen roomCode={phoneRoomCode(room)} finalRoundsLeft={duelFinalRounds(view)}>
      <PhoneStrip gameName={gameName} progress={progress} right={<Timer deadline={deadline} clock={clock} />} />
      <PhaseEnter phaseKey={`${view.roundNumber}:${view.phase}:${view.duel?.index ?? ""}`}>
        <OnStage {...props} />
      </PhaseEnter>
    </PhoneScreen>
  );
}
