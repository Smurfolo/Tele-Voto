// The frame every duelling game's TV shares: the header, whatever the game shows before the duels,
// and the duel on stage.
import type { ReactNode } from "react";
import { doubledRoundsLeft, type DuelView } from "@opg/sdk";
import type { HostRoomView } from "@opg/protocol";
import { format, useLocale } from "@opg/i18n";
import { TvHeader } from "../chrome";
import type { ServerClock } from "../game-ui";
import { PhaseEnter } from "../motion";
import { DuelTvReveal, DuelTvVote } from "./DuelTv";

export interface DuelRound {
  roundNumber: number;
  roundCount: number;
  pointsMultiplier: number;
}

/** Which round this is and, once the duels are on, which duel. */
export function useDuelProgress(view: DuelRound, duel: DuelView | null): string {
  const { t } = useLocale();
  const round = format(t.duel.roundOf, { number: view.roundNumber, count: view.roundCount });
  return duel === null ? round : `${round} · ${format(t.duel.duelOf, { number: duel.number, count: duel.count })}`;
}

/** Doubled rounds left, for the badge; null in a normal round. */
export function duelFinalRounds(view: DuelRound): number | null {
  return doubledRoundsLeft(view.pointsMultiplier, { number: view.roundNumber, count: view.roundCount });
}

export interface DuelStageProps {
  gameName: string;
  view: DuelRound & { phase: string; duel: DuelView | null };
  room: HostRoomView;
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
  /** The answers are made of other people's words, and look it. */
  clipped?: boolean;
  /** What the TV shows while the room writes. */
  desk: ReactNode;
}

export function DuelStage({ gameName, view, room, deadline, timerStartedAt, clock, clipped = false, desk }: DuelStageProps) {
  const { duel } = view;
  const progress = useDuelProgress(view, duel);
  const Shown = duel?.reveal === null ? DuelTvVote : DuelTvReveal;
  return (
    <div style={{ height: "100%", padding: "44px 72px 40px", display: "flex", flexDirection: "column", gap: 28, overflow: "hidden" }}>
      <TvHeader variant="game" gameName={gameName} progress={progress} roomCode={room.code} finalRoundsLeft={duelFinalRounds(view)} />
      <PhaseEnter phaseKey={`${view.roundNumber}:${view.phase}:${duel?.index ?? ""}`}>
        {duel === null ? desk : <Shown duel={duel} players={room.players} deadline={deadline} timerStartedAt={timerStartedAt} clock={clock} clipped={clipped} />}
      </PhaseEnter>
    </div>
  );
}
