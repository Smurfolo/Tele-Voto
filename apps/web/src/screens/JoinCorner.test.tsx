import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LocaleProvider } from "@opg/i18n";
import { makeHostView, makePlayer } from "./fixtures/room";
import { JoinCorner } from "./JoinCorner";

afterEach(cleanup);

function show(count: number, locked = false) {
  const players = Array.from({ length: count }, (_, index) => makePlayer({ id: `p${index}`, name: `Guest ${index}` }));
  render(
    <LocaleProvider>
      <JoinCorner view={makeHostView({ players, locked })} />
    </LocaleProvider>,
  );
}

describe("JoinCorner", () => {
  it("says where to join while there is a free seat", () => {
    show(7);
    expect(screen.getByText("Someone missing?")).toBeTruthy();
    expect(screen.getByText(window.location.host)).toBeTruthy();
  });

  it.each([
    ["full", 8, false],
    ["locked", 3, true],
  ])("stays away when the room is %s", (_, count, locked) => {
    show(count, locked);
    expect(screen.queryByText("Someone missing?")).toBeNull();
  });
});
