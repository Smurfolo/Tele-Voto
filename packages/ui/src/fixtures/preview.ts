// The cast and the rooms the newer games' previews are staged in: always the worst case, a full
// room of players whose names sit at the protocol's limit. Fixtures only: no screen loads this.
import { DEFAULT_ROOM_OPTIONS, type AvatarId, type HostRoomView, type PlayerId, type PlayerRoomView, type PlayerSummary } from "@opg/protocol";
import { DUEL_REVEAL_MS, type DuelReveal, type DuelView, type MyDuel } from "@opg/sdk";
import type { PreviewMoment } from "../game-ui";

export const PREVIEW_NOW = 1735689600000;
export const PREVIEW_DEADLINE = PREVIEW_NOW + 18_000;

const AVATARS: readonly AvatarId[] = ["star", "toast", "drop", "cloud", "cat", "mushroom", "ghost", "robot"];

export const PREVIEW_PLAYERS: PlayerSummary[] = AVATARS.map((avatar, index) => ({
  id: `p${index}`,
  name: `Wilhelmina ${"ABCDEFGH".charAt(index)}`,
  avatar,
  connected: true,
  isVip: index === 0,
  crowns: index % 3,
  waitingForNextGame: false,
}));
export const PREVIEW_IDS: PlayerId[] = PREVIEW_PLAYERS.map(({ id }) => id);
export const PREVIEW_TOTALS: Record<PlayerId, number> = Object.fromEntries(PREVIEW_IDS.map((id, index) => [id, 2400 - index * 250]));

export interface PreviewGame {
  id: string;
  canReact: boolean;
  view: unknown;
  /** When the phase ends. Near it, everything in the phase has landed. */
  deadline?: number;
}

function commonRoom({ id, canReact, view, deadline = PREVIEW_DEADLINE }: PreviewGame) {
  return {
    code: "BKTZ",
    sharedScreen: true,
    hostConnected: true,
    phase: "in-game" as const,
    lobbyScreen: "join" as const,
    players: PREVIEW_PLAYERS,
    vipId: "p0",
    locked: false,
    games: [],
    selectedGameId: id,
    packs: [],
    lastResult: null,
    game: { id, canReact, view, deadline, timerStartedAt: null, stage: null },
    serverNow: PREVIEW_NOW,
    contentLanguage: "en" as const,
    options: DEFAULT_ROOM_OPTIONS,
  };
}

/** One TV preview of a game. */
export function hostPreview(label: string, game: PreviewGame) {
  const room: HostRoomView = { role: "host", ...commonRoom(game) };
  return { label: `Host: ${label}`, surface: "host" as const, view: game.view, room };
}

/** One phone preview of a game, as player `you`. */
export function phonePreview(label: string, you: PlayerId, game: PreviewGame) {
  const room: PlayerRoomView = { role: "player", you, ...commonRoom(game) };
  return { label: `Phone: ${label}`, surface: "phone" as const, view: game.view, room };
}

/** The same phone in a room with no TV: it carries the host view as its stage. */
export function noTvPreview<View, Stage>({ label, room, ...preview }: { label: string; surface: "phone"; view: View; room: PlayerRoomView }, stage: Stage) {
  const game = room.game === null ? null : { ...room.game, stage };
  return { ...preview, label: label.replace("Phone:", "Phone (no-TV):"), room: { ...room, sharedScreen: false, hostConnected: false, game }, stage };
}

/** The deadline of a phase that is almost over: everything in it has landed. */
export const PREVIEW_SETTLED = PREVIEW_NOW + 1000;

// ---------- Duels ----------

const REVEAL: DuelReveal = {
  authorIds: ["p0", "p1"],
  voterIds: [["p2", "p3", "p4", "p5"], ["p6", "p7"]],
  outcome: "won",
  winner: 0,
  sweep: false,
  lenderIds: [],
};

/** The room and everyone in it, for the duels of one game with this prompt and these answers. */
export function duelPreviews(prompt: string, answers: [string, string], lenderIds: PlayerId[]) {
  const vote: DuelView = {
    round: 1, index: 6, number: 7, count: 8, prompt, answers, votedIds: ["p2", "p4", "p5"], voterCount: 6, reveal: null, points: null, wordsBy: null,
  };
  const shown = (reveal: Partial<DuelReveal>, points: Record<PlayerId, number>, over: Partial<DuelView> = {}): DuelView => ({
    ...vote, votedIds: [], reveal: { ...REVEAL, ...reveal }, points, ...over,
  });
  const reveals = {
    won: shown({ lenderIds }, { p0: 1333, p1: 667, p2: 100 }),
    sweep: shown({ sweep: true, voterIds: [["p2", "p3", "p4", "p5", "p6", "p7"], []] }, { p0: 2500, p1: 0 }),
    tie: shown({ outcome: "tie", winner: null, voterIds: [["p2"], ["p3"]] }, { p0: 1000, p1: 1000 }),
    walkover: shown({ outcome: "walkover", winner: 0, voterIds: [[], []] }, { p0: 1000, p1: 0 }, { answers: [answers[0], null] }),
    "no votes": shown({ outcome: "no-votes", winner: null, voterIds: [[], []] }, { p0: 0, p1: 0 }),
  };
  return { vote, unopposed: { ...vote, votedIds: [], voterCount: 0, answers: [answers[0], null] satisfies DuelView["answers"] }, reveals };
}

/** Which side of a previewed duel each phone is on. */
export const PREVIEW_SEATS = {
  author: { mySide: 0, myVote: null },
  loser: { mySide: 1, myVote: null },
  voter: { mySide: null, myVote: null },
  voted: { mySide: null, myVote: 0 },
  mistaken: { mySide: null, myVote: 1 },
} satisfies Record<string, MyDuel>;

/** Every duel screen of one game, given how the game wraps a duel in its own two views. */
export function duelScreens(
  id: string,
  duels: ReturnType<typeof duelPreviews>,
  hostView: (duel: DuelView) => PreviewGame["view"],
  playerView: (duel: DuelView, mine: MyDuel) => PreviewGame["view"],
) {
  const voting = (duel: DuelView) => ({ id, canReact: false, view: hostView(duel) });
  const seated = (duel: DuelView, mine: MyDuel) => ({ id, canReact: duel.reveal !== null, view: playerView(duel, mine), deadline: duel.reveal === null ? PREVIEW_DEADLINE : PREVIEW_SETTLED });
  const { vote, unopposed, reveals } = duels;
  const justBegun = PREVIEW_NOW + DUEL_REVEAL_MS - 500;
  const noTv = (label: string, you: PlayerId, duel: DuelView, mine: MyDuel) => noTvPreview(phonePreview(label, you, seated(duel, mine)), hostView(duel));
  return [
    hostPreview("vote", voting(vote)),
    hostPreview("vote, one answer", voting(unopposed)),
    phonePreview("vote open", "p3", seated(vote, PREVIEW_SEATS.voter)),
    phonePreview("vote locked", "p2", seated(vote, PREVIEW_SEATS.voted)),
    phonePreview("vote on my own duel", "p0", seated(vote, PREVIEW_SEATS.author)),
    phonePreview("nothing to vote on", "p3", seated(unopposed, PREVIEW_SEATS.voter)),
    ...Object.entries(reveals).map(([name, duel]) =>
      hostPreview(`reveal, ${name}`, { id, canReact: true, view: hostView(duel), deadline: PREVIEW_SETTLED }),
    ),
    hostPreview("reveal, votes only", { id, canReact: true, view: hostView(reveals.won), deadline: justBegun }),
    phonePreview("reveal, waiting", "p2", { ...seated(reveals.won, PREVIEW_SEATS.voted), deadline: justBegun }),
    phonePreview("reveal, won", "p0", seated(reveals.won, PREVIEW_SEATS.author)),
    phonePreview("reveal, lost", "p1", seated(reveals.won, PREVIEW_SEATS.loser)),
    phonePreview("reveal, picked the winner", "p2", seated(reveals.won, PREVIEW_SEATS.voted)),
    phonePreview("reveal, picked the other", "p6", seated(reveals.won, PREVIEW_SEATS.mistaken)),
    phonePreview("reveal, tie", "p0", seated(reveals.tie, PREVIEW_SEATS.author)),
    noTv("vote open", "p3", vote, PREVIEW_SEATS.voter),
    noTv("vote locked", "p2", vote, PREVIEW_SEATS.voted),
    noTv("vote on my own duel", "p0", vote, PREVIEW_SEATS.author),
    noTv("nothing to vote on", "p3", unopposed, PREVIEW_SEATS.voter),
    noTvPreview(phonePreview("reveal, votes only", "p2", { ...seated(reveals.won, PREVIEW_SEATS.voted), deadline: justBegun }), hostView(reveals.won)),
    noTv("reveal, won", "p0", reveals.won, PREVIEW_SEATS.author),
    noTv("reveal, picked the winner", "p2", reveals.sweep, PREVIEW_SEATS.voted),
    noTv("reveal, tie", "p0", reveals.tie, PREVIEW_SEATS.author),
  ];
}

/** The reveals of a duelling game's previews that `/dev/moments` replays. */
export const duelMoments: PreviewMoment[] = [
  { host: "Host: reveal, won", chip: "won", durationMs: DUEL_REVEAL_MS, phones: ["Phone: reveal, won", "Phone: reveal, lost", "Phone: reveal, picked the winner"], noTvPhones: ["Phone (no-TV): reveal, won"] },
  { host: "Host: reveal, tie", chip: "tie", durationMs: DUEL_REVEAL_MS, phones: ["Phone: reveal, tie"], noTvPhones: ["Phone (no-TV): reveal, tie"] },
];
