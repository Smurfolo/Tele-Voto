// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LocaleProvider } from "@opg/i18n";
import { stolenHostViewSchema, stolenPlayerViewSchema, type StolenAction } from "../state";
import { stolenWordsUi } from "./index";
import { stolenWordsPreviews } from "./preview";

afterEach(cleanup);

/** Puts one preview on screen, and hands back what the phone sends. */
function show(label: string) {
  const preview = stolenWordsPreviews.find((each) => each.label === label);
  if (preview === undefined) throw new Error(`no preview is called ${label}`);
  const send = vi.fn<(action: StolenAction) => void>();
  const { room } = preview;
  if (room.game === null) throw new Error(`${label} has no game on`);
  const { view, deadline, timerStartedAt } = room.game;
  const stage = room.sharedScreen ? null : stolenHostViewSchema.parse(room.game.stage);
  const timing = { deadline, timerStartedAt, clock: { now: () => room.serverNow } };
  render(
    <LocaleProvider>
      {room.role === "host" ? (
        <stolenWordsUi.Host view={stolenHostViewSchema.parse(view)} room={room} {...timing} />
      ) : (
        <stolenWordsUi.Phone view={stolenPlayerViewSchema.parse(view)} room={room} {...timing} stage={stage} send={send} />
      )}
    </LocaleProvider>,
  );
  return send;
}

it.each(stolenWordsPreviews.map(({ label }) => label))("%s has something to read", (label) => {
  show(label);
  expect(document.body.textContent).not.toBe("");
});

it("sends the trimmed reply to the first question still open", () => {
  const send = show("Phone: collect");
  const box = screen.getByRole("textbox");
  fireEvent.submit(box);
  expect(send).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: " I like trains " } });
  fireEvent.submit(box);
  expect(send).toHaveBeenCalledWith({ type: "reply", round: 0, opener: 0, text: "I like trains" });
});

const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("builds the answer in the order the words were tapped, and puts one back", () => {
  const send = show("Phone: compose");
  for (const word of ["mammut", "pizza", "gatto"]) tap(word);
  tap("pizza");
  tap("pizza");
  tap("Send it");
  expect(send).toHaveBeenCalledWith({ type: "compose", round: 0, duel: 0, tiles: [0, 11, 8] });
});

it("clears the sentence, and sends no empty one", () => {
  show("Phone: compose");
  tap("mammut");
  tap("Clear");
  expect(screen.getByRole("button", { name: "Send it" })).toHaveProperty("disabled", true);
});

it("takes no word that would make the answer too long", () => {
  show("Phone: compose");
  for (const word of ["commendatore", "immediatamente", "camminando", "sommergibile", "grammatica", "frigorifero", "formaggio"]) tap(word);
  expect(screen.getByRole("button", { name: "telecomando" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "il" })).toHaveProperty("disabled", false);
});
