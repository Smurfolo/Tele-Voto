import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { en, LocaleProvider } from "@opg/i18n";
import type { DuelView, DuelVote, MyDuel } from "@opg/sdk";
import { duelPreviews, duelScreens, PREVIEW_NOW, PREVIEW_PLAYERS, PREVIEW_SEATS, PREVIEW_SETTLED } from "../fixtures/preview";
import { SentCard } from "../waiting/SentCard";
import { WaitingTv } from "../waiting/WaitingTv";
import { DuelPhoneFrame } from "./DuelPhoneFrame";
import { DuelPhoneReveal, DuelPhoneVote, duelHeadline } from "./DuelPhone";
import { DuelStage } from "./DuelStage";
import { DuelTvReveal, DuelTvVote, duelVerdict } from "./DuelTv";

afterEach(cleanup);

const { vote, unopposed, reveals } = duelPreviews("Prompt?", ["left", "right"], ["p6", "gone"]);
const common = { players: PREVIEW_PLAYERS, deadline: PREVIEW_SETTLED, timerStartedAt: null, clock: { now: () => PREVIEW_NOW } };

const revealOf = (duel: DuelView) => {
  if (duel.reveal === null) throw new Error("a reveal was expected");
  return duel.reveal;
};

describe("what a reveal says", () => {
  it.each([
    [reveals.won, "Wilhelmina A wins the duel!"],
    [reveals.sweep, "Clean sweep!"],
    [reveals.tie, "It's a tie!"],
    [reveals.walkover, "Wilhelmina A wins unopposed"],
    [reveals["no votes"], "No votes, no points"],
  ])("on the TV", (duel, line) => {
    expect(duelVerdict(en, revealOf(duel), PREVIEW_PLAYERS)).toBe(line);
  });

  it("to each phone, by its part in the duel", () => {
    const headline = (seat: keyof typeof PREVIEW_SEATS, duel = reveals.won) => duelHeadline(en, revealOf(duel), PREVIEW_SEATS[seat]);
    expect([headline("author"), headline("loser"), headline("voted"), headline("mistaken"), headline("author", reveals.tie)]).toEqual([
      "You won!", "Not this time", "You picked the winner", "The room has spoken", "Nobody won",
    ]);
  });
});

describe("the TV", () => {
  it("shows both answers and how many voted, but no author", () => {
    render(<LocaleProvider><DuelTvVote duel={vote} {...common} /></LocaleProvider>);
    expect(screen.getByText("left")).toBeDefined();
    expect(screen.getByText(/3 of 6 voted/)).toBeDefined();
    expect(document.body.textContent).not.toContain("Wilhelmina");
  });

  it("asks for no votes on a lone answer", () => {
    render(<LocaleProvider><DuelTvVote duel={unopposed} {...common} /></LocaleProvider>);
    expect(screen.getByText("Nothing to vote on here.")).toBeDefined();
    expect(screen.getByText("No answer")).toBeDefined();
  });

  it("holds the winner back while the votes are counted, then names everyone", () => {
    const atStart = { ...common, timerStartedAt: PREVIEW_NOW };
    render(<LocaleProvider><DuelTvReveal duel={reveals.won} {...atStart} /></LocaleProvider>);
    expect(screen.getByText("The votes are in…")).toBeDefined();
    expect(document.body.textContent).not.toContain("wins the duel");
    cleanup();
    render(<LocaleProvider><DuelTvReveal duel={reveals.won} {...common} /></LocaleProvider>);
    expect(screen.getByText("Wilhelmina A wins the duel!")).toBeDefined();
    expect(screen.getByText(`Words lent by Wilhelmina G, ${en.common.someone}`)).toBeDefined();
  });
});

const faceOn = (word: string) => screen.getByText(word).querySelector("svg");

describe("answers cut from other people's words", () => {
  const cut = { ...reveals.won, answers: ["My cold tea", "right"] satisfies DuelView["answers"], wordsBy: [["p6", null, "p7"], ["p2"]] satisfies DuelView["wordsBy"] };

  it("read as one sentence, and show whose words they were only with the winner", () => {
    render(<LocaleProvider><DuelTvReveal duel={cut} {...common} timerStartedAt={PREVIEW_NOW} clipped /></LocaleProvider>);
    expect(screen.getByText("My cold tea")).toBeDefined();
    expect(faceOn("My")).toBeNull();
    cleanup();
    render(<LocaleProvider><DuelTvReveal duel={cut} {...common} clipped /></LocaleProvider>);
    expect(faceOn("My")).not.toBeNull();
    expect(faceOn("cold")).toBeNull();
    expect(screen.getByText(/^Words lent by/)).toBeDefined();
  });

  it("stay words when the room does not say whose they were, and when none came", () => {
    render(<LocaleProvider><DuelTvReveal duel={{ ...cut, wordsBy: null }} {...common} clipped /></LocaleProvider>);
    expect(screen.getByText("My cold tea")).toBeDefined();
    cleanup();
    render(<LocaleProvider><DuelTvVote duel={unopposed} {...common} clipped /></LocaleProvider>);
    expect(screen.getByText("No answer")).toBeDefined();
  });
});

describe("a phone", () => {
  it("votes with one tap, and only when there is something to vote on", () => {
    const onVote = vi.fn<(vote: DuelVote) => void>();
    render(<LocaleProvider><DuelPhoneVote duel={vote} mine={PREVIEW_SEATS.voter} players={PREVIEW_PLAYERS} onVote={onVote} /></LocaleProvider>);
    fireEvent.click(screen.getByRole("button", { name: "right" }));
    expect(onVote).toHaveBeenCalledWith({ round: 1, duel: 6, side: 1 });
    cleanup();
    render(<LocaleProvider><DuelPhoneVote duel={unopposed} mine={PREVIEW_SEATS.voter} players={PREVIEW_PLAYERS} onVote={onVote} /></LocaleProvider>);
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("shows the points a duel paid this player", () => {
    render(<LocaleProvider><DuelPhoneReveal duel={reveals.won} mine={PREVIEW_SEATS.author} me="p0" {...common} /></LocaleProvider>);
    expect(screen.getByText("You won!")).toBeDefined();
    expect(screen.getByText("+1,333")).toBeDefined();
  });
});

describe("a phone with no TV in the room", () => {
  const phone = (duel: DuelView, mine: MyDuel, me = "p2", over = {}) => render(<LocaleProvider>{duel.reveal === null
    ? <DuelPhoneVote duel={duel} mine={mine} players={PREVIEW_PLAYERS} isStaged onVote={vi.fn<(vote: DuelVote) => void>()} />
    : <DuelPhoneReveal duel={duel} mine={mine} me={me} isStaged {...common} {...over} />}</LocaleProvider>);

  it("never sends anyone to a TV once they have voted, and counts the votes", () => {
    phone(vote, PREVIEW_SEATS.voted);
    expect(screen.getByText("Vote's in! Waiting for the others.")).toBeDefined();
    expect(screen.getByText("3 of 6 voted")).toBeDefined();
    expect(document.body.textContent).not.toContain("TV");
  });

  it("shows the whole duel to its author and to whoever has no vote, and no names", () => {
    phone(vote, PREVIEW_SEATS.author);
    for (const text of ["Prompt?", "left", "right"]) expect(screen.getByText(text)).toBeDefined();
    expect(document.body.textContent).not.toContain("Wilhelmina");
    cleanup();
    phone(unopposed, PREVIEW_SEATS.voter);
    for (const text of ["Prompt?", "left", "No answer", "Nothing to vote on here."]) expect(screen.getByText(text)).toBeDefined();
  });

  it("holds the winner and the authors back until the votes are read, then shows both sides", () => {
    phone(reveals.won, PREVIEW_SEATS.voted, "p2", { timerStartedAt: PREVIEW_NOW });
    expect(screen.getByText("The votes are in…")).toBeDefined();
    expect(screen.getByText("4 votes")).toBeDefined();
    expect(screen.queryByText("Wilhelmina A")).toBeNull();
    cleanup();
    phone(reveals.won, PREVIEW_SEATS.voted);
    for (const text of ["You picked the winner", "Wilhelmina A", "Wilhelmina B", "+1,333", "+667"]) expect(screen.getByText(text)).toBeDefined();
    expect(screen.getByText(`Words lent by Wilhelmina G, ${en.common.someone}`)).toBeDefined();
  });
});

describe("the frames around a duel", () => {
  const screens = duelScreens("snap-back", duelPreviews("Prompt?", ["left", "right"], []), (duel) => duel, (duel) => duel);
  const roomOf = (role: "host" | "player") => screens.map(({ room }) => room).find((room) => room.role === role);
  const round = { roundNumber: 2, roundCount: 2, pointsMultiplier: 2 };
  const timing = { deadline: common.deadline, timerStartedAt: null, clock: common.clock };

  it.each([
    [null, "the desk"],
    [vote, "right"],
    [reveals.tie, "It's a tie!"],
  ])("show the desk, the vote or the reveal", (duel, text) => {
    const host = roomOf("host");
    const phone = roomOf("player");
    if (host?.role !== "host" || phone?.role !== "player") throw new Error("both surfaces were expected");
    const view = { ...round, phase: "any", duel };
    render(<LocaleProvider><DuelStage gameName="Snap" view={view} room={host} {...timing} desk={<p>the desk</p>} /></LocaleProvider>);
    expect(screen.getByText(text)).toBeDefined();
    cleanup();
    const mine = duel === null ? null : PREVIEW_SEATS.voter;
    render(<LocaleProvider><DuelPhoneFrame gameName="Snap" view={{ ...view, mine }} room={phone} {...timing} onVote={vi.fn<(vote: DuelVote) => void>()} stage={null} desk={<p>the desk</p>} /></LocaleProvider>);
    expect(screen.getByText(text)).toBeDefined();
  });

  it("show who is done below the desk on a phone with no TV", () => {
    const room = roomOf("player");
    if (room?.role !== "player") throw new Error("a phone was expected");
    const view = { ...round, phase: "write", duel: null, mine: null };
    render(<LocaleProvider><DuelPhoneFrame gameName="Snap" view={view} room={{ ...room, sharedScreen: false }} {...timing} onVote={vi.fn<(vote: DuelVote) => void>()} stage={{ playerIds: ["p0", "p1"], doneIds: ["p1"] }} desk={<p>the desk</p>} /></LocaleProvider>);
    expect(screen.getByText("the desk")).toBeDefined();
    expect(screen.getByText("1 of 2 are done")).toBeDefined();
    expect(screen.getByText("Room BKTZ")).toBeDefined();
  });

  it("list who is done and who is still at it", () => {
    render(<LocaleProvider><WaitingTv title="Write" detail="Now" playerIds={["p0", "p1", "gone"]} doneIds={["p0"]} players={PREVIEW_PLAYERS} {...timing} /></LocaleProvider>);
    expect(screen.getAllByText("Done")).toHaveLength(1);
    expect(screen.getAllByText("Working…")).toHaveLength(2);
  });

  it("keep up as one player after another finishes", () => {
    const waiting = (doneIds: string[]) => (
      <LocaleProvider><WaitingTv title="Write" detail="Now" playerIds={["p0", "p1"]} doneIds={doneIds} players={PREVIEW_PLAYERS} {...timing} /></LocaleProvider>
    );
    const { rerender } = render(waiting([]));
    rerender(waiting(["p1"]));
    expect(screen.getAllByText("Done")).toHaveLength(1);
    rerender(waiting(["p1", "p0"]));
    expect(screen.getAllByText("Done")).toHaveLength(2);
  });

  it("tell a finished phone to wait, in the game's own words if it has any", () => {
    render(<LocaleProvider><SentCard /><SentCard title="Sold" detail="Well done" /></LocaleProvider>);
    expect(screen.getByText("All in!")).toBeDefined();
    expect(screen.getByText("Sold")).toBeDefined();
  });
});
