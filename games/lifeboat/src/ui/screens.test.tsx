// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider, type Locale } from "@opg/i18n";
import { lifeboatHostViewSchema, lifeboatPlayerViewSchema, STEADY_MS, WAVES_EACH, type LifeboatAction, type LifeboatHostView } from "../state";
import { captainLine } from "./captain";
import { CAPTAIN_LINES, CAPTAIN_MOMENTS } from "./captain-lines";
import { lifeboatUi } from "./index";
import { lifeboatPreviews } from "./preview";

afterEach(cleanup);

function previewOf(label: string) {
  const preview = lifeboatPreviews.find((each) => each.label === label);
  if (preview === undefined) throw new Error(`no preview is called ${label}`);
  return preview.room;
}

/** Puts one preview on screen, and hands back what the phone sends. */
function show(label: string) {
  const room = previewOf(label);
  const send = vi.fn<(action: LifeboatAction) => void>();
  if (room.game === null) throw new Error(`${label} has no game on`);
  const { view, deadline, timerStartedAt } = room.game;
  const timing = { deadline, timerStartedAt, clock: { now: () => room.serverNow } };
  render(
    <LocaleProvider>
      {room.role === "host" ? (
        <lifeboatUi.Host view={lifeboatHostViewSchema.parse(view)} room={room} {...timing} />
      ) : (
        <lifeboatUi.Phone view={lifeboatPlayerViewSchema.parse(view)} room={room} {...timing} stage={null} send={send} />
      )}
    </LocaleProvider>,
  );
  return send;
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

/** A press at a time of our choosing: the phone reads it off the event. */
function pressAt(name: string, timeStamp: number): void {
  const button = screen.getByRole("button", { name });
  const click = createEvent.click(button);
  Object.defineProperty(click, "timeStamp", { value: timeStamp });
  fireEvent(button, click);
}

function pass(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const pad = () => screen.getByText("Keep your finger on the ring. Time starts at the first touch.").nextElementSibling ?? document.body;

const firstLine = (moment: (typeof CAPTAIN_MOMENTS)[number]) => CAPTAIN_LINES.it[moment][0];

it.each(lifeboatPreviews.map(({ label }) => label))("%s has something to read", (label) => {
  show(label);
  expect(document.body.textContent).not.toBe("");
});

describe("a question on the phone", () => {
  it("sends the option that was tapped", () => {
    const send = show("Phone: question");
    press(/^C Mamme/);
    expect(send).toHaveBeenCalledWith({ type: "pick", question: 6, option: 2 });
  });

  it("takes no second answer", () => {
    show("Phone: question, locked");
    for (const button of screen.getAllByRole("button", { name: /mammoni|mammut/i })) expect(button).toHaveProperty("disabled", true);
  });
});

describe("the swimmers' phones", () => {
  it("sends a number of fish, and nothing else", () => {
    const send = show("Phone: challenge, shoal");
    const box = screen.getByRole("textbox");
    expect(screen.getByRole("button", { name: "Send" })).toHaveProperty("disabled", true);
    fireEvent.submit(box);
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: "2x7" } });
    press("Send");
    expect(send).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [27] });
  });

  it("sends the signals once six are in, and lets a player start over", () => {
    const send = show("Phone: challenge, signals");
    press("Star");
    press("Start over");
    for (const name of ["Triangle", "Circle", "Circle", "Square", "Star", "Triangle"]) press(name);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [0, 1, 1, 2, 3, 0] });
  });

  it("measures a breath from one press to the next", () => {
    const send = show("Phone: challenge, breath");
    pressAt("Go under", 1000);
    expect(send).not.toHaveBeenCalled();
    pressAt("Come up!", 10_900.4);
    expect(send).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [9900] });
  });

  it("climbs the rope and clings to the crate that was tapped", () => {
    const climb = show("Phone: challenge, ropes");
    press("D");
    expect(climb).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [3] });
    cleanup();
    const cling = show("Phone: challenge, crates");
    press("6");
    expect(cling).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [5] });
  });

  it("waits quietly once the try is in", () => {
    show("Phone: challenge, sent");
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("holding on to the ring", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    // happy-dom lays nothing out: every box is empty and at the corner, so the ring is always there.
    Element.prototype.setPointerCapture = () => {};
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts at the first touch, and counts only the time held", () => {
    const send = show("Phone: challenge, steady");
    pass(20_000);
    expect(send).not.toHaveBeenCalled();
    fireEvent.pointerDown(pad());
    fireEvent.pointerMove(pad());
    pass(4000);
    fireEvent.pointerUp(pad());
    pass(STEADY_MS);
    expect(send).toHaveBeenCalledTimes(1);
    const [sent] = send.mock.calls[0] ?? [];
    const held = sent?.type === "attempt" ? (sent.value[0] ?? 0) : 0;
    expect(held).toBeGreaterThan(3800);
    expect(held).toBeLessThan(4200);
  });

  it("never counts more than there is to hold", () => {
    const send = show("Phone: challenge, steady");
    fireEvent.pointerDown(pad());
    pass(STEADY_MS * 2);
    expect(send).toHaveBeenCalledWith({ type: "attempt", question: 6, value: [STEADY_MS] });
  });
});

describe("the dry players' phones", () => {
  it("cuts the rope, or feeds the shark, that was tapped", () => {
    const cut = show("Phone: challenge, cut a rope");
    press("B");
    expect(cut).toHaveBeenCalledWith({ type: "sabotage", question: 6, spot: 1 });
    cleanup();
    const hide = show("Phone: challenge, hide a shark");
    press("5");
    expect(hide).toHaveBeenCalledWith({ type: "sabotage", question: 6, spot: 4 });
  });

  it("does it once", () => {
    show("Phone: challenge, rope cut");
    expect(screen.getByText("Done. Look innocent.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "B" })).toBeNull();
  });

  it("sends waves, and says how many are left", () => {
    const send = show("Phone: challenge, waves");
    expect(screen.getByText(`Waves left: ${WAVES_EACH - 1}`)).toBeDefined();
    press("Send a wave!");
    expect(send).toHaveBeenCalledWith({ type: "sabotage", question: 6, spot: 0 });
  });

  it("only watches a challenge there is no way to spoil", () => {
    show("Phone: challenge, dry");
    expect(screen.getByText("Warm and dry")).toBeDefined();
  });
});

describe("the captain", () => {
  const room = previewOf("Host: question");
  const base = lifeboatHostViewSchema.parse(room.game?.view);
  const says = (over: Partial<LifeboatHostView>, locale: Locale = "it") => captainLine({ ...base, mood: 0, questionIndex: 0, ...over }, room.players, locale, "qualcuno");

  it("fills in the blanks of every line, in both languages", () => {
    const lines = [CAPTAIN_LINES.it, CAPTAIN_LINES.en].flatMap((pool) => CAPTAIN_MOMENTS.flatMap((moment) => pool[moment]));
    for (const line of lines) expect(line.replaceAll(/\{(?:name|shark|prey|option)\}/g, "")).not.toMatch(/[{}]/);
  });

  it("has a line for every turn the game can take", () => {
    const reveal: Partial<LifeboatHostView> = { phase: "reveal", picks: {}, correct: 0, overboard: [], fallen: [], sharks: [] };
    const rescue: Partial<LifeboatHostView> = { phase: "rescue", turned: [], saboteurs: [], rescued: ["p1"], overboard: [] };
    expect(says({ questionNumber: 1 })).toBe(firstLine("welcome"));
    expect(says({ questionNumber: 2 })).toBe(firstLine("question"));
    expect(says({ isRace: true, questionNumber: 1 })).toBe(firstLine("raceStart"));
    expect(says({ isRace: true, questionNumber: 2 })).toBe(firstLine("race"));
    expect(says(reveal)).toBe(firstLine("allRight"));
    expect(says({ ...reveal, overboard: ["p1"] })).toBe(firstLine("stillWet"));
    expect(says({ ...reveal, fallen: ["p1", "p2"], overboard: ["p1", "p2"] })).toBe(firstLine("manyFell"));
    expect(says({ ...reveal, isRace: true })).toBe(firstLine("raceReveal"));
    expect(says({ ...rescue })).toBe(firstLine("allUp"));
    expect(says({ ...rescue, overboard: ["p2"] })).toBe(firstLine("someUp"));
    expect(says({ ...rescue, rescued: [], overboard: ["p2"] })).toBe(firstLine("noneUp"));
    expect(says({ phase: "boat" })).toBe(firstLine("boat"));
  });

  it("names who fell, who bit, who turned and who cannot be trusted", () => {
    const name = (id: string) => room.players.find((player) => player.id === id)?.name ?? "";
    const reveal: Partial<LifeboatHostView> = { phase: "reveal", correct: 0, picks: {}, fallen: ["p1"] };
    const isNamed = (moment: "oneFell" | "shark" | "traitor" | "bite", over: Partial<LifeboatHostView>, who: string) => {
      const at = CAPTAIN_LINES.it[moment].findIndex((line) => /\{(?:name|shark)\}/.test(line));
      expect(says({ ...over, questionIndex: at })).toContain(name(who));
    };
    isNamed("oneFell", reveal, "p1");
    isNamed("bite", { ...reveal, isRace: true, bites: [{ shark: "p5", prey: "p2" }] }, "p5");
    isNamed("shark", { phase: "rescue", turned: ["p7"] }, "p7");
    isNamed("traitor", { phase: "rescue", turned: [], saboteurs: ["p3"] }, "p3");
  });

  it("quotes the wrong answer half the room fell for", () => {
    const picks = Object.fromEntries(base.playerIds.map((id, index) => [id, index % 2]));
    const quoted = CAPTAIN_LINES.it.herd.findIndex((line) => line.includes("{option}"));
    expect(says({ phase: "reveal", correct: 0, picks, questionIndex: quoted })).toContain(base.options[1] ?? "");
  });
});
