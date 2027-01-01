// View builders. The card on the table goes to the speaker and to the team that listens, never to
// the TV or to anyone who has to guess it.
import type { PlayerId } from "@opg/protocol";
import { cardOnTable, passesLeft } from "./cards";
import type { Role, TeamIndex, TongueHostView, TonguePlayerView, TongueState } from "./state";
import { teamOf, teamOnTurn } from "./teams";

export function buildHostView(state: TongueState): TongueHostView {
  const [first, second] = state.teams;
  return {
    phase: state.phase,
    turnNumber: state.turnIndex + 1,
    turnCount: state.turnCount,
    team: teamOnTurn(state.turnIndex),
    speakerId: state.speakerId,
    teams: [
      { playerIds: [...first], score: state.teamScores[0] },
      { playerIds: [...second], score: state.teamScores[1] },
    ],
    played: state.played.map((card) => ({ ...card })),
    passesLeft: passesLeft(state.played),
    gained: state.gained === null ? null : [...state.gained],
    totals: { ...state.scores },
  };
}

function roleOf(state: TongueState, playerId: PlayerId, myTeam: TeamIndex): Role {
  if (playerId === state.speakerId) return "speaker";
  return myTeam === teamOnTurn(state.turnIndex) ? "guesser" : "listener";
}

export function buildPlayerView(state: TongueState, playerId: PlayerId): TonguePlayerView {
  const myTeam = teamOf(state.teams, playerId) ?? 0;
  const role = roleOf(state, playerId, myTeam);
  const card = role === "guesser" ? null : cardOnTable(state);
  return {
    ...buildHostView(state),
    role,
    myTeam,
    card: card === null ? null : { word: card.word, forbidden: [...card.forbidden] },
    myPoints: state.gained === null ? null : state.gained[myTeam],
  };
}
