// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@opg/i18n";
import { snapHostViewSchema, snapPlayerViewSchema, type SnapAction } from "../state";
import { snapBackUi } from "./index";
import { snapBackPreviews } from "./preview";

afterEach(cleanup);

/** Puts one preview on screen, and hands back what the phone sends. */
function show(label: string) {
  const preview = snapBackPreviews.find((each) => each.label === label);
  if (preview === undefined) throw new Error(`no preview is called ${label}`);
  const send = vi.fn<(action: SnapAction) => void>();
  const { room } = preview;
  if (room.game === null) throw new Error(`${label} has no game on`);
  const { view, deadline, timerStartedAt } = room.game;
  const stage = room.sharedScreen ? null : snapHostViewSchema.parse(room.game.stage);
  const timing = { deadline, timerStartedAt, clock: { now: () => room.serverNow } };
  render(
    <LocaleProvider>
      {room.role === "host" ? (
        <snapBackUi.Host view={snapHostViewSchema.parse(view)} room={room} {...timing} />
      ) : (
        <snapBackUi.Phone view={snapPlayerViewSchema.parse(view)} room={room} {...timing} stage={stage} send={send} />
      )}
    </LocaleProvider>,
  );
  return send;
}

it.each(snapBackPreviews.map(({ label }) => label))("%s has something to read", (label) => {
  show(label);
  expect(document.body.textContent).not.toBe("");
});

it("sends the trimmed answer for the first prompt still open", () => {
  const send = show("Phone: write");
  const button = screen.getByRole("button", { name: "Send it" });
  expect(button).toHaveProperty("disabled", true);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "  soup  " } });
  fireEvent.click(button);
  expect(send).toHaveBeenCalledWith({ type: "answer", round: 0, duel: 0, text: "soup" });
});

it("sends nothing for an answer of spaces, even with Enter", () => {
  const send = show("Phone: write");
  const box = screen.getByRole("textbox");
  fireEvent.change(box, { target: { value: "   " } });
  fireEvent.submit(box);
  expect(send).not.toHaveBeenCalled();
});

it("votes for the answer that was tapped, once", () => {
  const send = show("Phone: vote open");
  const [, second] = screen.getAllByRole("button");
  if (second === undefined) throw new Error("two answers expected");
  fireEvent.click(second);
  expect(send).toHaveBeenCalledWith({ type: "vote", round: 1, duel: 6, side: 1 });
  cleanup();
  show("Phone: vote locked");
  for (const button of screen.getAllByRole("button")) expect(button).toHaveProperty("disabled", true);
});

it("offers no vote on a player's own duel", () => {
  show("Phone: vote on my own duel");
  expect(screen.queryAllByRole("button")).toEqual([]);
  expect(screen.getByText("This duel is yours")).toBeDefined();
});
