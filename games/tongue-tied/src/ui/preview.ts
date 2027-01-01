// Sample Tongue Tied screens for the dev gallery and the layout suite, all of them the worst case.
import type { PreviewMoment } from "@opg/ui";
import { hostPreview, phonePreview, PREVIEW_IDS, PREVIEW_SETTLED } from "@opg/ui/preview";
import { MAX_CARDS_PER_TURN, PASSES_PER_TURN, RECAP_MS, type Outcome, type PlayedCard, type TongueHostView, type TonguePlayerView } from "../state";

/** As long as a word gets, and wider than any we ship. */
export const STRESS_TEXT = "Commendatore Mammamommom";

const CARD = { word: STRESS_TEXT, forbidden: ["commendatore mammone", "mamma mia che mammut", "mammut ammaccato mmm", "gommoso commendatore", "mummia ammutolita mm"] };
const ID = "tongue-tied";
const SPEAKER = "p0";

/** How each card of the fullest turn went: every pass spent, the last one caught by the bell, and rows that wrap. */
const FULL_OUTCOMES: Outcome[] = [
  ...Array.from({ length: MAX_CARDS_PER_TURN - PASSES_PER_TURN - 1 }, (_, at): Outcome => (at < 5 ? "slip" : "guessed")),
  ...Array.from({ length: PASSES_PER_TURN }, (): Outcome => "pass"),
  "bell",
];

/** A turn as long as one gets, with words as wide as they get. */
const FULL_TURN: PlayedCard[] = FULL_OUTCOMES.map((outcome, at) => ({ word: `Commendatore Mammamomm ${"ABCDEFGHIJKLMNOP".charAt(at)}`, outcome }));
const PLAYED: PlayedCard[] = [{ word: "Pizza", outcome: "guessed" }, { word: "Giraffa", outcome: "pass" }, { word: STRESS_TEXT, outcome: "slip" }];

const HOST: TongueHostView = {
  phase: "ready",
  turnNumber: 7,
  turnCount: 8,
  team: 0,
  speakerId: SPEAKER,
  teams: [
    { playerIds: PREVIEW_IDS.filter((_, at) => at % 2 === 0), score: 5200 },
    { playerIds: PREVIEW_IDS.filter((_, at) => at % 2 === 1), score: 4400 },
  ],
  played: [],
  passesLeft: 3,
  gained: null,
  totals: Object.fromEntries(PREVIEW_IDS.map((id, at) => [id, at % 2 === 0 ? 5200 : 4400])),
};
const TALK: TongueHostView = { ...HOST, phase: "talk" };
const LATER: TongueHostView = { ...TALK, played: PLAYED, passesLeft: 2 };
const RECAP: TongueHostView = { ...HOST, phase: "recap", played: FULL_TURN, passesLeft: 0, gained: [1400, 1000] };
const EMPTY: TongueHostView = { ...RECAP, played: [], passesLeft: 3, gained: [0, 0] };

function tv(label: string, view: TongueHostView) {
  const isRecap = view.phase === "recap";
  return hostPreview(label, { id: ID, canReact: isRecap, view, ...(isRecap && { deadline: PREVIEW_SETTLED }) });
}

const ROLES = { p0: "speaker", p2: "guesser", p1: "listener" } as const;

function playerView(you: keyof typeof ROLES, host: TongueHostView): TonguePlayerView {
  const role = ROLES[you];
  const myTeam = role === "listener" ? 1 : 0;
  return {
    ...host,
    role,
    myTeam,
    card: host.phase === "talk" && role !== "guesser" ? CARD : null,
    myPoints: host.gained?.[myTeam] ?? null,
  };
}

function phone(label: string, you: keyof typeof ROLES, host: TongueHostView) {
  return phonePreview(label, you, { id: ID, canReact: host.phase === "recap", view: playerView(you, host) });
}

/** The same phone in a room with no TV: it carries the host view as its stage. */
function noTvPhone(label: string, you: keyof typeof ROLES, host: TongueHostView) {
  const { room, ...preview } = phone(label, you, host);
  const game = room.game === null ? null : { ...room.game, stage: host };
  return { ...preview, label: `Phone (no-TV): ${label}`, room: { ...room, sharedScreen: false, hostConnected: false, game }, stage: host };
}

export const tongueTiedPreviews = [
  tv("ready", HOST),
  tv("talk, first word", TALK),
  tv("talk", LATER),
  tv("recap", RECAP),
  tv("recap, nothing played", EMPTY),
  phone("ready, my turn", "p0", HOST),
  phone("ready, about to guess", "p2", HOST),
  phone("ready, about to listen", "p1", HOST),
  phone("talk, speaking", "p0", LATER),
  phone("talk, no passes left", "p0", { ...LATER, passesLeft: 0 }),
  phone("talk, guessing", "p2", LATER),
  phone("talk, listening", "p1", LATER),
  phone("recap, points", "p0", RECAP),
  phone("recap, no points", "p1", EMPTY),
  noTvPhone("ready, my turn", "p0", HOST),
  noTvPhone("ready, about to listen", "p1", HOST),
  noTvPhone("talk, speaking", "p0", LATER),
  noTvPhone("talk, guessing", "p2", LATER),
  noTvPhone("talk, guessing the first word", "p2", TALK),
  noTvPhone("talk, listening", "p1", LATER),
  noTvPhone("recap, points", "p0", RECAP),
  noTvPhone("recap, no points", "p1", EMPTY),
];

export const tongueTiedMoments: PreviewMoment[] = [
  { host: "Host: recap", chip: "recap", durationMs: RECAP_MS, phones: ["Phone: recap, points", "Phone: recap, no points"], noTvPhones: ["Phone (no-TV): recap, points", "Phone (no-TV): recap, no points"] },
];
