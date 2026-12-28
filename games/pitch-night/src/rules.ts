// Pitch Night's helpers that need neither a clock nor an rng: who does what, and what it pays.
import type { PlayerId } from "@opg/protocol";
import { emptyDoodle } from "@opg/sdk";
import { PITCH_POINTS_PER_TOKEN, POINTS_PER_TOKEN, TOKENS, TOP_BONUS, type Funding, type Invention, type PitchState } from "./state";

/** Everyone invents something for the problem of the player before them in the ring. */
export function dealInventions(ring: readonly PlayerId[], problemOf: (playerId: PlayerId) => string): Invention[] {
  return ring.flatMap((problemBy, seat) => {
    const inventorId = ring[(seat + 1) % ring.length];
    if (inventorId === undefined || inventorId === problemBy) return [];
    return [{ problem: problemOf(problemBy), problemBy, inventorId, name: "", doodle: emptyDoodle(), done: false, presenterId: null }];
  });
}

/** Something to show: a drawing, or at least a name. */
export function isPitchable({ doodle, name }: Invention): boolean {
  return doodle.s.length > 0 || name !== "";
}

/**
 * Who sells the invention: the player two seats on from its problem, who neither wrote it nor
 * drew it, so everyone presents once. If they have left the game, the next one along.
 */
export function pickPresenter(state: PitchState, invention: Invention): PlayerId | null {
  const { ring, playerIds } = state;
  const seat = ring.indexOf(invention.inventorId);
  const around = ring.map((_, step) => ring[(seat + 1 + step) % ring.length]);
  return around.find((id): id is PlayerId => id !== undefined && id !== invention.inventorId && playerIds.includes(id)) ?? null;
}

/** Whether there is anything this player may put a token on. */
export function canInvest(state: PitchState, playerId: PlayerId): boolean {
  return state.inventions.some((invention) => invention.inventorId !== playerId);
}

/** One number per invention, none on the player's own, and between one token and all of them. */
export function isInvestment(state: PitchState, playerId: PlayerId, tokens: readonly number[]): boolean {
  if (tokens.length !== state.inventions.length) return false;
  const spent = tokens.reduce((sum, count) => sum + count, 0);
  return spent >= 1 && spent <= TOKENS && state.inventions.every((invention, slot) => invention.inventorId !== playerId || tokens[slot] === 0);
}

export function fundingOf(state: PitchState): Funding[] {
  return state.inventions.map((_, slot) => {
    const backers = Object.fromEntries(
      Object.entries(state.investments).flatMap(([id, tokens]): Array<[PlayerId, number]> => {
        const count = tokens[slot] ?? 0;
        return count > 0 ? [[id, count]] : [];
      }),
    );
    return { tokens: Object.values(backers).reduce((sum, count) => sum + count, 0), backers };
  });
}

/** The most tokens any invention took: 0 when nobody invested. */
export function topFunding(funding: readonly Funding[]): number {
  return Math.max(0, ...funding.map(({ tokens }) => tokens));
}

/** What each player still in the game earned, as inventor and as presenter. */
export function pointsFrom(state: PitchState, funding: readonly Funding[]): Record<PlayerId, number> {
  const top = topFunding(funding);
  const earned = (id: PlayerId) =>
    state.inventions.reduce((sum, invention, slot) => {
      const { tokens = 0, backers = {} } = funding[slot] ?? {};
      const bonus = top > 0 && tokens === top ? TOP_BONUS : 0;
      const invented = invention.inventorId === id ? tokens * POINTS_PER_TOKEN + bonus : 0;
      const sold = invention.presenterId === id ? (tokens - (backers[id] ?? 0)) * PITCH_POINTS_PER_TOKEN : 0;
      return sum + invented + sold;
    }, 0);
  return Object.fromEntries(state.playerIds.map((id) => [id, earned(id)]));
}

export function withoutKey<V>(record: Record<PlayerId, V>, playerId: PlayerId): Record<PlayerId, V> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => id !== playerId));
}
