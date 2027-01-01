// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@opg/i18n";
import { pitchHostViewSchema, pitchPlayerViewSchema, type PitchAction } from "../state";
import { pitchNightUi } from "./index";
import { pitchNightPreviews } from "./preview";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

/** Puts one preview on screen, and hands back what the phone sends. */
function show(label: string) {
  const preview = pitchNightPreviews.find((each) => each.label === label);
  if (preview === undefined) throw new Error(`no preview is called ${label}`);
  const send = vi.fn<(action: PitchAction) => void>();
  const { room } = preview;
  if (room.game === null) throw new Error(`${label} has no game on`);
  const { view, deadline, timerStartedAt } = room.game;
  const stage = room.sharedScreen ? null : pitchHostViewSchema.parse(room.game.stage);
  const timing = { deadline, timerStartedAt, clock: { now: () => room.serverNow } };
  render(
    <LocaleProvider>
      {room.role === "host" ? (
        <pitchNightUi.Host view={pitchHostViewSchema.parse(view)} room={room} {...timing} />
      ) : (
        <pitchNightUi.Phone view={pitchPlayerViewSchema.parse(view)} room={room} {...timing} stage={stage} send={send} />
      )}
    </LocaleProvider>,
  );
  return send;
}

it.each(pitchNightPreviews.map(({ label }) => label))("%s has something to read", (label) => {
  show(label);
  expect(document.body.textContent).not.toBe("");
});

it("sends the problem somebody wrote, or the one they picked", () => {
  const send = show("Phone: problem");
  const box = screen.getByRole("textbox");
  fireEvent.submit(box);
  expect(send).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: " My cat snores " } });
  fireEvent.submit(box);
  expect(send).toHaveBeenLastCalledWith({ type: "problem", text: "My cat snores" });
  fireEvent.click(screen.getByRole("button", { name: /telefona sempre a mezzanotte/ }));
  expect(send).toHaveBeenLastCalledWith({ type: "problem", text: "La mamma del commendatore telefona sempre a mezzanotte" });
});

it("saves the name when its field is left, and hands the drawing in with it", () => {
  const send = show("Phone: drawing");
  const box = screen.getByLabelText("Name of the invention");
  fireEvent.change(box, { target: { value: " Sock Radar " } });
  fireEvent.blur(box);
  expect(send).toHaveBeenLastCalledWith({ type: "name", name: "Sock Radar" });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(send).toHaveBeenLastCalledWith({ type: "done", name: "Sock Radar" });
});

it("saves a name still being typed when the bell may go, once the typing pauses", () => {
  vi.useFakeTimers();
  try {
    const send = show("Phone: drawing");
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Sock" } });
    vi.advanceTimersByTime(300);
    fireEvent.change(box, { target: { value: "Sock Radar" } });
    vi.advanceTimersByTime(1000);
    const names = send.mock.calls.map(([action]) => action).filter(({ type }) => type === "name");
    expect(names).toEqual([{ type: "name", name: "Sock Radar" }]);
  } finally {
    vi.useRealTimers();
  }
});

it("sends a squiggle for a player who cannot draw", () => {
  const send = show("Phone: drawing, blank pad");
  fireEvent.click(screen.getByRole("button", { name: "I can't draw" }));
  expect(send.mock.calls.map(([action]) => action.type)).toEqual(["strokes", "done"]);
});

it("lets the presenter end their pitch", () => {
  const send = show("Phone: selling");
  fireEvent.click(screen.getByRole("button", { name: "I'm done" }));
  expect(send).toHaveBeenCalledWith({ type: "pitch-done", pitch: 7 });
});

it("puts the drawing on every phone when there is no TV, and the button on the seller's", () => {
  const send = show("Phone (no-TV): selling");
  expect(document.querySelector("canvas")).not.toBeNull();
  expect(document.body.textContent).not.toContain("TV");
  fireEvent.click(screen.getByRole("button", { name: "I'm done" }));
  expect(send).toHaveBeenCalledWith({ type: "pitch-done", pitch: 7 });
  cleanup();
  show("Phone (no-TV): pitch of my own invention");
  expect(document.querySelector("canvas")).not.toBeNull();
  expect(screen.getByText("That one is yours")).toBeDefined();
  expect(screen.queryByRole("button", { name: "I'm done" })).toBeNull();
});

it("holds the winner back on a phone with no TV, then names who was behind each invention", () => {
  show("Phone (no-TV): result, coming up");
  expect(screen.queryByText("14 coins")).toBeNull();
  expect(screen.getByText("9 coins")).toBeDefined();
  cleanup();
  show("Phone (no-TV): result");
  expect(screen.getByText("14 coins")).toBeDefined();
  expect(screen.getByText(/Invented by Wilhelmina A/)).toBeDefined();
});

const adds = () => screen.getAllByRole("button", { name: /^Add a coin/ });

function press(button: HTMLElement | undefined): void {
  if (button === undefined) throw new Error("no such button");
  fireEvent.click(button);
}

it("shares out five coins, takes one back, and offers none for the player's own", () => {
  const send = show("Phone: investing");
  expect(adds()).toHaveLength(7);
  expect(screen.getByRole("button", { name: "Invest" })).toHaveProperty("disabled", true);
  for (let coin = 0; coin < 5; coin += 1) press(adds()[0]);
  expect(adds().every((button) => button.hasAttribute("disabled"))).toBe(true);
  press(screen.getAllByRole("button", { name: /^Take a coin/ })[0]);
  press(adds()[1]);
  press(screen.getByRole("button", { name: "Invest" }));
  expect(send).toHaveBeenCalledWith({ type: "invest", tokens: [0, 4, 1, 0, 0, 0, 0, 0] });
});
