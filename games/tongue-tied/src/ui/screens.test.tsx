// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@opg/i18n";
import { SILENT_HANDLE, SILENT_ENGINE, SoundProvider, type SoundEngine } from "@opg/ui";
import { tongueHostViewSchema, tonguePlayerViewSchema, type TongueAction, type TongueHostView } from "../state";
import { tongueTiedUi } from "./index";
import { STRESS_TEXT, tongueTiedPreviews } from "./preview";
import { LISTENER_SETTLE_MS, SPEAKER_SETTLE_MS } from "./useSettled";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Lets a card stay on screen for a while. */
function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function previewOf(label: string) {
  const preview = tongueTiedPreviews.find((each) => each.label === label);
  if (preview === undefined) throw new Error(`no preview is called ${label}`);
  return preview;
}

/** Puts one preview on screen, and hands back what the phone sends. */
function show(label: string) {
  const send = vi.fn<(action: TongueAction) => void>();
  const { room } = previewOf(label);
  if (room.game === null) throw new Error(`${label} has no game on`);
  const { view, deadline, timerStartedAt } = room.game;
  const stage = room.sharedScreen ? null : tongueHostViewSchema.parse(room.game.stage);
  const timing = { deadline, timerStartedAt, clock: { now: () => room.serverNow } };
  render(
    <LocaleProvider>
      {room.role === "host" ? (
        <tongueTiedUi.Host view={tongueHostViewSchema.parse(view)} room={room} {...timing} />
      ) : (
        <tongueTiedUi.Phone view={tonguePlayerViewSchema.parse(view)} room={room} {...timing} stage={stage} send={send} />
      )}
    </LocaleProvider>,
  );
  return send;
}

it.each(tongueTiedPreviews.map(({ label }) => label))("%s has something to read", (label) => {
  show(label);
  expect(screen.getAllByRole("heading").length).toBeGreaterThan(0);
});

it("starts the turn when the speaker is ready", () => {
  const send = show("Phone: ready, my turn");
  fireEvent.click(screen.getByRole("button", { name: "Go!" }));
  expect(send).toHaveBeenCalledWith({ type: "start", turn: 6 });
});

it("sends a guess and a pass for the card on the table", () => {
  const send = show("Phone: talk, speaking");
  fireEvent.click(screen.getByRole("button", { name: "Guessed!" }));
  expect(send).not.toHaveBeenCalled();
  wait(SPEAKER_SETTLE_MS);
  fireEvent.click(screen.getByRole("button", { name: "Guessed!" }));
  fireEvent.click(screen.getByRole("button", { name: "Pass (2)" }));
  expect(send.mock.calls).toEqual([[{ type: "guessed", turn: 6, card: 3 }], [{ type: "pass", turn: 6, card: 3 }]]);
});

it("offers no pass once they are spent", () => {
  show("Phone: talk, no passes left");
  wait(SPEAKER_SETTLE_MS);
  expect(screen.getByRole("button", { name: "Guessed!" })).toHaveProperty("disabled", false);
  expect(screen.getByRole("button", { name: "Pass (0)" })).toHaveProperty("disabled", true);
});

it("lets the other team call a forbidden word", () => {
  const send = show("Phone: talk, listening");
  // A teammate who called the last card a moment later must not call this one.
  wait(LISTENER_SETTLE_MS - 1);
  fireEvent.click(screen.getByRole("button", { name: "They said it!" }));
  expect(send).not.toHaveBeenCalled();
  wait(1);
  fireEvent.click(screen.getByRole("button", { name: "They said it!" }));
  expect(send).toHaveBeenCalledWith({ type: "slip", turn: 6, card: 3 });
});

it("gives whoever guesses no word and nothing to tap", () => {
  show("Phone: talk, guessing");
  expect(screen.queryByText(STRESS_TEXT)).toBeNull();
  expect(screen.queryByRole("button", { name: "Guessed!" })).toBeNull();
});

it("sounds the buzzer for a forbidden word, once, and nothing for what was already played", () => {
  const play = vi.fn<SoundEngine["play"]>(() => SILENT_HANDLE);
  const preview = previewOf("Host: talk");
  const { room } = preview;
  if (room.role !== "host") throw new Error("the preview is not a TV's");
  const view = tongueHostViewSchema.parse(preview.view);
  const tv = (shown: TongueHostView) => (
    <LocaleProvider>
      <SoundProvider engine={{ ...SILENT_ENGINE, play }}>
        <tongueTiedUi.Host view={shown} room={room} deadline={null} timerStartedAt={null} clock={{ now: () => room.serverNow }} />
      </SoundProvider>
    </LocaleProvider>
  );
  const { rerender } = render(tv(view));
  expect(play).not.toHaveBeenCalled();
  rerender(tv({ ...view, played: [...view.played, { word: "Gatto", outcome: "slip" }] }));
  expect(play.mock.calls).toEqual([["buzzer", undefined]]);
});

it("shows both teams and the room code before a turn when there is no TV", () => {
  show("Phone (no-TV): ready, about to listen");
  expect(screen.getByText("Room BKTZ")).toBeTruthy();
  for (const { name } of previewOf("Phone (no-TV): ready, about to listen").room.players) expect(screen.getByText(name)).toBeTruthy();
});

it("tells whoever guesses who describes and what the last word was when there is no TV, but never the next one", () => {
  show("Phone (no-TV): talk, guessing the first word");
  expect(screen.getByText("Wilhelmina A describes")).toBeTruthy();
  expect(screen.queryByText(STRESS_TEXT)).toBeNull();
  cleanup();
  show("Phone (no-TV): talk, guessing");
  expect(screen.getByText("The last one was")).toBeTruthy();
  expect(screen.getByText("Forbidden: 1")).toBeTruthy();
});

it("goes over the turn's words on the phone when there is no TV", () => {
  show("Phone (no-TV): recap, points");
  for (const row of ["Guessed", "Forbidden", "Passed", "Out of time"]) expect(screen.getByText(row)).toBeTruthy();
  expect(screen.getAllByRole("listitem").length).toBe(16);
});

it("buzzes for a forbidden word and for the end of the turn when there is no TV, and stays still beside one", () => {
  const vibrate = vi.fn<(pattern: number | number[]) => boolean>(() => true);
  Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
  const { room } = previewOf("Phone (no-TV): talk, guessing");
  if (room.role !== "player" || room.game === null) throw new Error("the preview is not a phone in a game");
  const view = tonguePlayerViewSchema.parse(room.game.view);
  const base = tongueHostViewSchema.parse(room.game.stage);
  const phone = (stage: TongueHostView | null) => (
    <LocaleProvider>
      <tongueTiedUi.Phone view={view} room={room} deadline={null} timerStartedAt={null} clock={{ now: () => room.serverNow }} stage={stage} send={vi.fn<(action: TongueAction) => void>()} />
    </LocaleProvider>
  );
  const slipped: TongueHostView = { ...base, played: [...base.played, { word: "Gatto", outcome: "slip" }] };
  const { rerender } = render(phone(base));
  expect(vibrate).not.toHaveBeenCalled();
  rerender(phone(slipped));
  expect(vibrate).toHaveBeenCalledTimes(1);
  rerender(phone({ ...slipped, phase: "recap" }));
  expect(vibrate).toHaveBeenCalledTimes(2);
  cleanup();
  const beside = render(phone(null));
  beside.rerender(phone(null));
  expect(vibrate).toHaveBeenCalledTimes(2);
  Reflect.deleteProperty(navigator, "vibrate");
});
