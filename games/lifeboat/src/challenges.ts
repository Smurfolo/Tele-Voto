// The challenges a swimmer can win their way back aboard with. Three are the swimmer against the
// sea: count a shoal, repeat the signals, hold your breath. In the other three everyone who is not
// swimming plays against them: cut a rope, hide sharks under the crates, send waves.
import type { Rng } from "@opg/sdk";
import type { PlayerId } from "@opg/protocol";
import {
  CRATE_HOLDS, SEQUENCE_LENGTH, SIGNAL_COUNT, SPOT_COUNTS, STEADY_MS, type Attempt, type Challenge, type ChallengeType, type Fish,
} from "./state";

const MIN_FISH = 14;
const EXTRA_FISH = 24;
const COLUMNS = 10;
const ROWS = 5;
const MIN_SIZE = 4;
const SIZES = 4;

/** A fish's height for each percent of its width, in percent of the water's own height. */
const FISH_HEIGHT = 2.7;

/** Small and big ones, each anywhere in its own cell of a grid, so none hides another. */
function makeShoal(rng: Rng): Fish[] {
  const cells = Array.from({ length: COLUMNS * ROWS }, (_, cell) => cell);
  return rng.shuffle(cells).slice(0, MIN_FISH + rng.int(EXTRA_FISH)).map((cell) => {
    const size = MIN_SIZE + rng.int(SIZES);
    return {
      x: (cell % COLUMNS) * 10 + rng.int(11 - size),
      y: Math.floor(cell / COLUMNS) * 20 + rng.int(Math.floor(21 - size * FISH_HEIGHT)),
      size,
      left: rng.int(2) === 0,
    };
  });
}

const MAKERS = {
  shoal: (startedAt, rng) => ({ type: "shoal", startedAt, fish: makeShoal(rng) }),
  signals: (startedAt, rng) => ({
    type: "signals", startedAt, sequence: Array.from({ length: SEQUENCE_LENGTH }, () => rng.int(SIGNAL_COUNT)),
  }),
  breath: (startedAt, rng) => ({ type: "breath", startedAt, targetMs: (5 + rng.int(6)) * 1000 }),
  ropes: (startedAt) => ({ type: "ropes", startedAt, traps: [] }),
  crates: (startedAt) => ({ type: "crates", startedAt, traps: [] }),
  steady: (startedAt) => ({ type: "steady", startedAt }),
} satisfies Record<ChallengeType, (startedAt: number, rng: Rng) => Challenge>;

export function makeChallenge(type: ChallengeType, startedAt: number, rng: Rng): Challenge {
  return MAKERS[type](startedAt, rng);
}

/** A sabotage and a solo challenge by turns, so the dry players are never left watching twice. */
export function challengeOrder(rng: Rng): ChallengeType[] {
  const solo = rng.shuffle<ChallengeType>(["shoal", "signals", "breath"]);
  return rng.shuffle<ChallengeType>(["ropes", "crates", "steady"]).flatMap((type, index) => {
    const next = solo[index];
    return next === undefined ? [type] : [type, next];
  });
}

type SpotChallenge = Extract<Challenge, { traps: number[] }>;

export function isSpotChallenge(challenge: Challenge): challenge is SpotChallenge {
  return challenge.type === "ropes" || challenge.type === "crates";
}

const TRAP_COUNTS = { ropes: 1, crates: 2 };

/** The traps go where most saboteurs wanted them. Ties, and spots nobody chose, are left to luck. */
export function withTraps(challenge: Challenge, sabotage: Record<PlayerId, number[]>, rng: Rng): Challenge {
  if (!isSpotChallenge(challenge)) return challenge;
  const wishes = Object.values(sabotage).flat();
  const votesFor = (spot: number) => wishes.filter((wish) => wish === spot).length;
  const spots = rng.shuffle(Array.from({ length: SPOT_COUNTS[challenge.type] }, (_, spot) => spot));
  const traps: number[] = [];
  while (traps.length < TRAP_COUNTS[challenge.type]) {
    const free = spots.filter((spot) => !traps.includes(spot));
    traps.push(free.reduce((best, spot) => (votesFor(spot) > votesFor(best) ? spot : best)));
  }
  return { ...challenge, traps };
}

/** What a perfect attempt would be or, for ropes and crates, the spots to stay away from. */
export function targetOf(challenge: Challenge): Attempt {
  if (isSpotChallenge(challenge)) return challenge.traps;
  if (challenge.type === "shoal") return [challenge.fish.length];
  if (challenge.type === "signals") return challenge.sequence;
  return [challenge.type === "steady" ? STEADY_MS : challenge.targetMs];
}

function errorOf(challenge: Challenge, attempt: Attempt): number {
  const target = targetOf(challenge);
  if (challenge.type !== "signals") return Math.abs((attempt[0] ?? 0) - (target[0] ?? 0));
  const slip = target.findIndex((signal, index) => attempt[index] !== signal);
  return slip === -1 ? 0 : target.length - slip;
}

/** How far off a swimmer with nobody to beat may be. */
function toleranceOf(challenge: Challenge): number {
  if (challenge.type === "shoal") return Math.ceil(challenge.fish.length / 5);
  if (challenge.type === "signals") return 1;
  return challenge.type === "steady" ? STEADY_MS / 2 : 800;
}

interface Try {
  id: PlayerId;
  attempt: Attempt;
}

/** Everyone on a sound rope climbs up. A crate also sinks when too many hang on to it. */
function offTheTraps({ type, traps }: SpotChallenge, tries: readonly Try[]): Try[] {
  const crowdAt = (spot: number | undefined) => tries.filter(({ attempt }) => attempt[0] === spot).length;
  const holds = type === "crates" ? CRATE_HOLDS : tries.length;
  return tries.filter(({ attempt: [spot = 0] }) => !traps.includes(spot) && crowdAt(spot) <= holds);
}

/**
 * Who climbs back aboard. Where swimmers are measured it is the better half, with everyone level
 * with the last of them; a lone swimmer has nobody to beat, so they have to come close enough.
 */
export function rescuedBy(challenge: Challenge, swimmers: readonly PlayerId[], attempts: Record<PlayerId, Attempt>): PlayerId[] {
  const tries = swimmers.flatMap((id) => {
    const attempt = attempts[id];
    return attempt === undefined ? [] : [{ id, attempt }];
  });
  if (isSpotChallenge(challenge)) return offTheTraps(challenge, tries).map(({ id }) => id);
  const errors = tries.map(({ attempt }) => errorOf(challenge, attempt));
  const places = Math.ceil(swimmers.length / 2);
  // Fewer than `places` did better: level with the last place up still counts.
  const isRescued = (error: number) =>
    swimmers.length === 1 ? error <= toleranceOf(challenge) : errors.filter((other) => other < error).length < places;
  return tries.filter(({ attempt }) => isRescued(errorOf(challenge, attempt))).map(({ id }) => id);
}

/** Whose sabotage kept somebody in the water: their trap caught a swimmer, or their waves did. */
export function saboteursOf(
  challenge: Challenge, sabotage: Record<PlayerId, number[]>, lost: readonly PlayerId[], attempts: Record<PlayerId, Attempt>,
): PlayerId[] {
  const caught = lost.flatMap((id) => attempts[id]?.slice(0, 1) ?? []);
  if (caught.length === 0) return [];
  const isGuilty = ([spot = -1]: number[]) =>
    !isSpotChallenge(challenge) || (challenge.traps.includes(spot) && caught.includes(spot));
  return Object.entries(sabotage).filter(([, choice]) => isGuilty(choice)).map(([id]) => id);
}
