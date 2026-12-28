import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { en, gameRules, LocaleProvider } from "@opg/i18n";
import { RulesButton, RulesProvider } from "./rules";

afterEach(cleanup);

function show(gameId: string, options: { startOpen?: boolean; withLabel?: boolean } = {}) {
  render(
    <LocaleProvider defaultLocale="en">
      <RulesProvider gameId={gameId} startOpen={options.startOpen}>
        <RulesButton withLabel={options.withLabel} />
      </RulesProvider>
    </LocaleProvider>,
  );
}

const firstStep = gameRules(en, "imposter")?.step1 ?? "";

describe("the rules on a phone", () => {
  it("opens from the question mark and closes from its button", () => {
    show("imposter");
    expect(screen.queryByText(firstStep)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: en.rules.title }));
    expect(screen.getByText(firstStep)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: en.rules.close }));
    expect(screen.queryByText(firstStep)).toBeNull();
  });

  it("can start open", () => {
    show("imposter", { startOpen: true });
    expect(screen.getByText(firstStep)).toBeTruthy();
  });

  it("writes its name beside the question mark when asked to", () => {
    show("imposter", { withLabel: true });
    expect(screen.getByRole("button", { name: en.rules.title }).textContent).toBe(`?${en.rules.title}`);
  });

  it("gives no button to a game with no rules written", () => {
    show("a-game-without-rules", { startOpen: true });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws nothing outside a provider", () => {
    render(<LocaleProvider defaultLocale="en"><RulesButton /></LocaleProvider>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
