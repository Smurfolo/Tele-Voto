// Who is in which team, and whose turn it is to speak.
import type { PlayerId } from "@opg/protocol";
import type { PlayerRecord, TeamIndex, TongueState } from "./state";

type Teams = TongueState["teams"];

/** Teams take turns, so the turn alone says whose it is. */
export function teamOnTurn(turnIndex: number): TeamIndex {
  return turnIndex % 2 === 0 ? 0 : 1;
}

export function otherTeam(team: TeamIndex): TeamIndex {
  return team === 0 ? 1 : 0;
}

export function teamOf(teams: Teams, playerId: PlayerId): TeamIndex | null {
  if (teams[0].includes(playerId)) return 0;
  return teams[1].includes(playerId) ? 1 : null;
}

/** Deals a shuffled room into two teams, one each in turn. */
export function dealTeams(playerIds: readonly PlayerId[]): Teams {
  return [playerIds.filter((_, at) => at % 2 === 0), playerIds.filter((_, at) => at % 2 === 1)];
}

/** Moves players over from the larger team until the two differ by one at most. */
export function evenTeams(teams: Teams): Teams {
  const [a, b] = teams;
  if (Math.abs(a.length - b.length) < 2) return teams;
  return evenTeams(a.length > b.length ? [a.slice(0, -1), [...b, ...a.slice(-1)]] : [[...a, ...b.slice(-1)], b.slice(0, -1)]);
}

/** Whoever has spoken least, from those whose phone is here when there are any. */
export function nextSpeaker(team: readonly PlayerId[], records: Record<PlayerId, PlayerRecord>, connectedIds: readonly PlayerId[]): PlayerId | undefined {
  const here = team.filter((id) => connectedIds.includes(id));
  const able = here.length > 0 ? here : team;
  const turnsOf = (id: PlayerId) => records[id]?.turns ?? 0;
  const fewest = Math.min(...able.map(turnsOf));
  return able.find((id) => turnsOf(id) === fewest);
}
