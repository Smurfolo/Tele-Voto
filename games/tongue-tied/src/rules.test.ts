import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM_OPTIONS, type PlayerId, type RoomOptions } from "@opg/protocol";
import { createRng, LEFT_PLAYER_GRACE_MS } from "@opg/sdk";
import { minutesMatchLength } from "@opg/sdk/testing";
import {
  CARD_POINTS, MAX_CARDS_PER_TURN, onAction, onDeadline, onPlayerRemoved, onPlayersChanged, PASSES_PER_TURN, READY_MS, RECAP_MS,
  setup, TALK_MS, tongueTied, TURNS_PER_TEAM, type TongueAction, type TongueState,
} from "./index";
import { evenTeams, otherTeam, teamOf, teamOnTurn } from "./teams";
import { buildHostView, buildPlayerView } from "./views";

const NOW = 1000;
const IDS = ["ada", "bo", "cy", "di", "eva", "fil"];

interface Room {
  ids?: readonly PlayerId[];
  connectedIds?: readonly PlayerId[];
  cards?: number;
  options?: RoomOptions;
}

function ctx({ ids = IDS, connectedIds = ids, cards = 80, options = DEFAULT_ROOM_OPTIONS }: Room = {}) {
  return {
    now: NOW,
    connectedIds,
    rng: createRng(5),
    options,
    players: ids.map((id) => ({ id, name: id, avatar: "cat" as const })),
    content: { kind: "forbidden-words" as const, items: Array.from({ length: cards }, (_, at) => ({ id: `c${at}`, word: `word ${at}`, forbidden: ["a", "b", "c", "d", "e"] })) },
  };
}

/** Everyone on the team that guesses, and everyone on the team that listens. */
function sides(state: TongueState) {
  const team = teamOnTurn(state.turnIndex);
  return { guessing: state.teams[team], listening: state.teams[otherTeam(team)] };
}

function talking(room: Room = {}): TongueState {
  const state = setup(ctx(room));
  return onAction(state, state.speakerId, { type: "start", turn: 0 }, ctx(room));
}

function play(state: TongueState, type: Exclude<TongueAction["type"], "start">, by = type === "slip" ? (sides(state).listening[0] ?? "") : state.speakerId): TongueState {
  return onAction(state, by, { type, turn: state.turnIndex, card: state.played.length }, ctx());
}

describe("the teams", () => {
  it.each([4, 5, 6])("split a room of %i as evenly as it goes", (count) => {
    const { teams } = setup(ctx({ ids: IDS.slice(0, count) }));
    expect(new Set(teams.flat())).toEqual(new Set(IDS.slice(0, count)));
    expect(teams.flat()).toHaveLength(count);
    expect(Math.abs(teams[0].length - teams[1].length)).toBeLessThan(2);
  });

  it("are evened out when one runs short", () => {
    expect(evenTeams([["a"], ["b", "c", "d"]])).toEqual([["a", "d"], ["b", "c"]]);
    expect(evenTeams([["a", "b", "c", "d"], ["e"]])).toEqual([["a", "b", "c"], ["e", "d"]]);
  });

  it("take turns, and everybody speaks before anyone speaks twice", () => {
    let state = setup(ctx());
    const speakers: PlayerId[] = [];
    for (let turn = 0; turn < IDS.length; turn += 1) {
      expect(teamOf(state.teams, state.speakerId)).toBe(turn % 2);
      speakers.push(state.speakerId);
      state = onDeadline(onDeadline(onDeadline(state, ctx()), ctx()), ctx());
    }
    expect(new Set(speakers)).toEqual(new Set(IDS));
  });
});

describe("getting ready", () => {
  it("starts when the speaker says so, and for nobody else", () => {
    const state = setup(ctx());
    for (const id of IDS.filter((each) => each !== state.speakerId)) expect(onAction(state, id, { type: "start", turn: 0 }, ctx())).toBe(state);
    expect(onAction(state, state.speakerId, { type: "start", turn: 1 }, ctx())).toBe(state);
    expect(onAction(state, state.speakerId, { type: "start", turn: 0 }, ctx())).toMatchObject({ phase: "talk", deadline: NOW + TALK_MS });
  });

  it("starts by itself when the time is up", () => {
    const state = setup(ctx());
    expect(onDeadline(state, ctx())).toMatchObject({ phase: "talk", speakerId: state.speakerId });
  });

  it("waits a moment for a speaker who dropped, then hands over to a teammate", () => {
    const state = setup(ctx());
    const here = { connectedIds: IDS.filter((id) => id !== state.speakerId) };
    const waiting = onPlayersChanged(state, ctx(here));
    expect(waiting.deadline).toBe(NOW + LEFT_PLAYER_GRACE_MS);
    expect(onPlayersChanged(waiting, ctx()).deadline).toBe(NOW + READY_MS);
    const handed = onDeadline(waiting, ctx(here));
    expect(handed.phase).toBe("ready");
    expect(handed.speakerId).not.toBe(state.speakerId);
    expect(teamOf(handed.teams, handed.speakerId)).toBe(0);
  });
});

describe("a turn", () => {
  it("shows the card to the speaker and the other team, and to nobody who guesses", () => {
    const state = talking();
    const word = state.deck[0]?.word ?? "";
    expect(JSON.stringify(buildHostView(state))).not.toContain(word);
    for (const id of sides(state).guessing) expect(buildPlayerView(state, id).card?.word ?? null).toBe(id === state.speakerId ? word : null);
    for (const id of sides(state).listening) expect(buildPlayerView(state, id).card?.word).toBe(word);
  });

  it("lets only the speaker tell a guess, and only the other team call a forbidden word", () => {
    const state = talking();
    const guesser = sides(state).guessing.find((id) => id !== state.speakerId);
    const listener = sides(state).listening[0];
    for (const id of [guesser, listener]) expect(play(state, "guessed", id)).toBe(state);
    for (const id of [guesser, state.speakerId]) expect(play(state, "slip", id)).toBe(state);
    expect(play(state, "guessed").played).toEqual([{ word: state.deck[0]?.word, outcome: "guessed" }]);
    expect(play(state, "slip").played).toEqual([{ word: state.deck[0]?.word, outcome: "slip" }]);
  });

  it("counts a card once, whoever taps twice or a moment too late", () => {
    const state = talking();
    const guessed = play(state, "guessed");
    expect(onAction(guessed, state.speakerId, { type: "guessed", turn: 0, card: 0 }, ctx())).toBe(guessed);
    expect(onAction(guessed, sides(state).listening[0] ?? "", { type: "slip", turn: 0, card: 0 }, ctx())).toBe(guessed);
  });

  it("allows a few passes and no more", () => {
    const spent = Array.from({ length: PASSES_PER_TURN }).reduce<TongueState>((state) => play(state, "pass"), talking());
    expect(spent.played).toHaveLength(PASSES_PER_TURN);
    expect(play(spent, "pass")).toBe(spent);
    expect(play(spent, "guessed").played).toHaveLength(PASSES_PER_TURN + 1);
  });

  it("pays the guessing team for its words and the other team for the forbidden ones", () => {
    const state = onDeadline(play(play(play(play(talking(), "guessed"), "pass"), "slip"), "guessed"), ctx());
    expect(state).toMatchObject({ phase: "recap", gained: [2 * CARD_POINTS, CARD_POINTS], teamScores: [2 * CARD_POINTS, CARD_POINTS] });
    expect(state.played.at(-1)?.outcome).toBe("bell");
    for (const id of sides(state).guessing) expect(state.scores[id]).toBe(2 * CARD_POINTS);
    for (const id of sides(state).listening) expect(state.scores[id]).toBe(CARD_POINTS);
  });

  it("ends early when it runs out of room for cards", () => {
    const full = Array.from({ length: MAX_CARDS_PER_TURN }).reduce<TongueState>((state) => play(state, "guessed"), talking());
    expect(full.phase).toBe("recap");
    expect(full.played).toHaveLength(MAX_CARDS_PER_TURN);
  });

  it("starts a spent deck over rather than running out", () => {
    const state = play(play(talking({ cards: 1 }), "guessed"), "guessed");
    expect(state.played.map(({ word }) => word)).toEqual(["word 0", "word 0"]);
  });
});

describe("somebody is kicked", () => {
  it("calls up a teammate when it was the next speaker", () => {
    const state = setup(ctx());
    const next = onPlayerRemoved(state, state.speakerId, ctx());
    expect(next.phase).toBe("ready");
    expect(next.scores).not.toHaveProperty(state.speakerId);
    expect(teamOf(next.teams, next.speakerId)).toBe(0);
  });

  it("ends the turn when it was the speaker, and keeps what was guessed", () => {
    const state = play(talking(), "guessed");
    expect(onPlayerRemoved(state, state.speakerId, ctx())).toMatchObject({ phase: "recap", gained: [CARD_POINTS, 0] });
  });

  it("ends the turn when the speaker has nobody left to talk to, then evens out the teams", () => {
    const state = talking({ ids: IDS.slice(0, 5) });
    const alone = sides(state).guessing.filter((id) => id !== state.speakerId).reduce((left, id) => onPlayerRemoved(left, id, ctx()), state);
    expect(alone.phase).toBe("recap");
    expect(Math.abs(alone.teams[0].length - alone.teams[1].length)).toBeLessThan(2);
  });

  it("moves a player over when the next turn would find a team alone", () => {
    const state = onDeadline(talking(), ctx());
    const { listening } = sides(state);
    const short = listening.slice(1).reduce((left, id) => onPlayerRemoved(left, id, ctx()), state);
    expect(short.phase).toBe("recap");
    expect(onDeadline(short, ctx()).teams.map((team) => team.length)).toEqual([2, 2]);
  });

  it("goes on when it was anybody else", () => {
    const state = talking();
    const left = onPlayerRemoved(state, sides(state).listening[0] ?? "", ctx());
    expect(left).toMatchObject({ phase: "talk", deadline: state.deadline });
    expect(onPlayerRemoved(left, "stranger", ctx())).toBe(left);
  });
});

describe("a game that is over", () => {
  it("changes for nothing any more", () => {
    let state = setup(ctx({ options: { ...DEFAULT_ROOM_OPTIONS, length: "quick" } }));
    while (!state.finished) state = onDeadline(state, ctx());
    expect(state.turnIndex).toBe(3);
    expect(onDeadline(state, ctx())).toBe(state);
    expect(onAction(state, state.speakerId, { type: "start", turn: 3 }, ctx())).toBe(state);
    expect(onPlayerRemoved(state, "ada", ctx())).toBe(state);
    expect(onPlayersChanged(state, ctx())).toBe(state);
  });
});

it("advertises the length its phases add up to", () => {
  const turnMs = READY_MS + TALK_MS + RECAP_MS;
  expect(minutesMatchLength(tongueTied.minutes, 2 * TURNS_PER_TEAM * turnMs)).toBe(true);
  expect(minutesMatchLength(tongueTied.quickMinutes?.(6) ?? 0, TURNS_PER_TEAM * turnMs)).toBe(true);
});
