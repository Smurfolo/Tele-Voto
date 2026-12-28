// When a duel's reveal says what: the votes first, then who won and who wrote it. The TV and the
// phones share it, so no phone gives the winner away early.
import { DUEL_REVEAL_MS } from "@opg/sdk";
import { anchorAt, type Beat } from "../moment/timeline";
import { reached, useMoment } from "../moment/useMoment";
import type { Moment } from "../moment/useMoment";
import type { ServerClock } from "../game-ui";

const DUEL_BEATS: readonly Beat[] = [
  { id: "votes", atMs: 0 },
  { id: "winner", atMs: 2500 },
];

export interface DuelMoment {
  isWinnerOut: boolean;
  /** True only for a screen that was up when the winner came out. */
  live: boolean;
}

export function duelMomentOf(moment: Moment): DuelMoment {
  const isWinnerOut = reached(moment, DUEL_BEATS, "winner");
  return { isWinnerOut, live: isWinnerOut && moment.live };
}

export interface DuelTiming {
  deadline: number | null;
  timerStartedAt: number | null;
  clock: ServerClock;
}

export function useDuelMoment({ deadline, timerStartedAt, clock }: DuelTiming): DuelMoment {
  return duelMomentOf(useMoment(DUEL_BEATS, anchorAt(timerStartedAt, deadline, DUEL_REVEAL_MS), clock));
}
