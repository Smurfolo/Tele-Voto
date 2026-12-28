import { describe, expect, it } from "vitest";
import {
  answerDuel, castDuelVote, closeDuel, dealDuels, DUEL_LAST_VOTE_MS, DUEL_UNOPPOSED_MS, DUEL_VOTE_MS, duelAwards, duelMultiplier, duelView,
  hasAnsweredDuels, myDuel, openDuel, pickDuelVote, settleDuel, sideOf, withoutDuelPlayer, type Duel, type DuelReveal, type DuelState,
} from "./duel";
import { LEFT_PLAYER_GRACE_MS } from "./grace";
import { createRng } from "./rng";

const IDS = ["ada", "bo", "cy", "di", "eli"];
const ctx = { now: 1000, connectedIds: IDS };

function duel(over: Partial<Duel> = {}): Duel {
  return { prompt: "p", authorIds: ["ada", "bo"], answers: ["left", "right"], ...over };
}

function stateWith(duels: Duel[], over: Partial<DuelState> = {}): DuelState {
  return {
    phase: "write", playerIds: IDS, roundIndex: 0, roundCount: 2, duels, duelIndex: 0, votes: {}, reveal: null, pointsThisRound: {},
    scores: Object.fromEntries(IDS.map((id) => [id, 0])), deadline: null, history: [], ...over,
  };
}

function opened(duels: Duel[], over: Partial<DuelState> = {}, at = ctx): DuelState {
  const state = openDuel(stateWith(duels, over), 0, at);
  if (state === null) throw new Error("no duel to open");
  return state;
}

/** Everyone listed votes for their side. */
function voted(state: DuelState, sides: Record<string, 0 | 1>): DuelState {
  return Object.entries(sides).reduce((now, [id, side]) => castDuelVote(now, id, { round: 0, duel: now.duelIndex, side }, ctx), state);
}

describe("dealing", () => {
  it("gives every player two different prompts, each against somebody else", () => {
    const duels = dealDuels(IDS, IDS.map((id) => ({ prompt: `about ${id}` })));
    expect(duels).toHaveLength(IDS.length);
    for (const id of IDS) expect(duels.filter((each) => sideOf(each, id) !== null)).toHaveLength(2);
    expect(duels.every(({ authorIds: [a, b] }) => a !== b)).toBe(true);
  });

  it("takes one answer a side, from its author alone", () => {
    const empty = [duel({ answers: [null, null] })];
    const once = answerDuel(empty, 0, "bo", "mine");
    expect(once?.[0]?.answers).toEqual([null, "mine"]);
    expect(answerDuel(once ?? [], 0, "bo", "again")).toBeNull();
    expect(answerDuel(empty, 0, "cy", "not mine")).toBeNull();
    expect(answerDuel(empty, 3, "bo", "nowhere")).toBeNull();
    expect(hasAnsweredDuels(once ?? [], "bo")).toBe(true);
    expect(hasAnsweredDuels(once ?? [], "ada")).toBe(false);
  });
});

describe("the vote", () => {
  it("skips a duel nobody answered, and says when none is left", () => {
    const blank = duel({ answers: [null, null] });
    expect(opened([blank, duel()]).duelIndex).toBe(1);
    expect(openDuel(stateWith([blank]), 0, ctx)).toBeNull();
  });

  it("waits a breath after the last vote, then closes by the clock", () => {
    const open = opened([duel()]);
    expect(open.deadline).toBe(ctx.now + DUEL_VOTE_MS);
    const all = voted(open, { cy: 0, di: 0, eli: 1 });
    expect(all.phase).toBe("vote");
    expect(all.deadline).toBe(ctx.now + DUEL_LAST_VOTE_MS);
  });

  it("takes no vote from an author, twice, late, or on a lone answer", () => {
    const open = opened([duel()]);
    expect(voted(open, { ada: 0 })).toBe(open);
    const once = voted(open, { cy: 0 });
    expect(voted(once, { cy: 1 })).toBe(once);
    expect(castDuelVote(open, "di", { round: 1, duel: 0, side: 0 }, ctx)).toBe(open);
    const lone = opened([duel({ answers: ["left", null] })]);
    expect(lone.deadline).toBe(ctx.now + DUEL_UNOPPOSED_MS);
    expect(voted(lone, { cy: 0 })).toBe(lone);
  });

  it("gives missing voters only the grace, and closes when a kick leaves nobody to wait for", () => {
    const open = opened([duel()], {}, { now: 1000, connectedIds: ["ada", "bo"] });
    expect(open.deadline).toBe(1000 + LEFT_PLAYER_GRACE_MS);
    const waiting = voted(opened([duel()]), { cy: 0, di: 0 });
    const kicked = settleDuel(withoutDuelPlayer(waiting, "eli"), ctx);
    expect(kicked.phase).toBe("reveal");
    expect(kicked.scores["eli"]).toBeUndefined();
  });
});

describe("the reveal", () => {
  it("shares the points by votes", () => {
    const shown = closeDuel(voted(opened([duel()]), { cy: 0, di: 0, eli: 1 }), ctx);
    expect(shown.reveal).toMatchObject({ outcome: "won", winner: 0, sweep: false });
    expect(shown.pointsThisRound).toMatchObject({ ada: 667, bo: 333, cy: 0 });
  });

  it("adds a bonus for every vote, doubles the last round, and pays whoever lent the words", () => {
    const lent = duel({ lenders: [{ cy: 2 }, { di: 5 }] });
    const last = opened([lent], { roundIndex: 1 });
    const all = ["cy", "di", "eli"].reduce((now, id) => castDuelVote(now, id, { round: 1, duel: 0, side: 0 }, ctx), last);
    const shown = closeDuel(all, ctx);
    expect(shown.reveal).toMatchObject({ sweep: true, lenderIds: ["cy"] });
    expect(shown.pointsThisRound).toEqual({ ada: 2500, bo: 0, cy: 200, di: 0, eli: 0 });
    expect(duelMultiplier({ roundIndex: 0, roundCount: 1 })).toBe(1);
  });

  it("knows a tie, no votes and a walkover", () => {
    expect(closeDuel(voted(opened([duel()]), { cy: 0, di: 1 }), ctx).reveal).toMatchObject({ outcome: "tie", winner: null });
    expect(closeDuel(opened([duel()]), ctx).reveal).toMatchObject({ outcome: "no-votes", winner: null });
    const lone = closeDuel(opened([duel({ answers: [null, "right"] })]), ctx);
    expect(lone.reveal).toMatchObject({ outcome: "walkover", winner: 1 });
    expect(lone.pointsThisRound).toMatchObject({ ada: 0, bo: 500 });
  });

  it("names nobody before it, and gives each player their side", () => {
    const open = voted(opened([duel()]), { cy: 1 });
    expect(duelView(stateWith([duel()]))).toBeNull();
    expect(duelView(open)).toMatchObject({ reveal: null, points: null, votedIds: ["cy"], voterCount: 3 });
    expect(myDuel(open, "bo")).toEqual({ mySide: 1, myVote: null });
    expect(myDuel(open, "cy")).toEqual({ mySide: null, myVote: 1 });
  });

  it("adds up every duel, whoever won, and leaves out players who have left", () => {
    const won = { authorIds: ["ada", "bo"], voterIds: [["cy", "di"], []], outcome: "won", winner: 0, sweep: true, lenderIds: [] } satisfies DuelReveal;
    const tie = { ...won, voterIds: [["cy"], ["di"]], outcome: "tie", winner: null, sweep: false } satisfies DuelReveal;
    const history = [won, won, won, tie];
    expect(duelAwards({ history, playerIds: IDS })).toEqual([
      { id: "sweeper", playerIds: ["ada"], value: 3 },
      { id: "crowd-pleaser", playerIds: ["ada"], value: 7 },
      { id: "good-eye", playerIds: ["cy", "di"], value: 3 },
    ]);
    expect(duelAwards({ history, playerIds: ["bo", "di"] })).toEqual([{ id: "good-eye", playerIds: ["di"], value: 3 }]);
    expect(duelAwards({ history: [], playerIds: IDS })).toEqual([]);
  });

  it("awards sweeps, votes and good guesses", () => {
    const shown = closeDuel(voted(opened([duel()]), { cy: 0, di: 0, eli: 0 }), ctx);
    expect(duelAwards(shown).map(({ id }) => id)).toEqual(expect.arrayContaining(["crowd-pleaser"]));
  });
});

function vote(state: DuelState, id: string) {
  return pickDuelVote(duelView(state), myDuel(state, id), createRng(1));
}

describe("a bot's vote", () => {
  it("comes once, from a voter, on a duel that takes votes", () => {
    const open = opened([duel()]);
    expect(vote(open, "cy")).toMatchObject({ type: "vote", round: 0, duel: 0 });
    expect(vote(open, "ada")).toBeNull();
    expect(vote(voted(open, { cy: 0 }), "cy")).toBeNull();
    expect(vote(opened([duel({ answers: ["left", null] })]), "cy")).toBeNull();
    expect(vote(closeDuel(open, ctx), "cy")).toBeNull();
    expect(vote(stateWith([duel()]), "cy")).toBeNull();
  });
});
