import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { en, LocaleProvider } from "@opg/i18n";
import { LanguagePicker } from "./LanguagePicker";

const pressed = () => screen.getAllByRole("button").map((button) => button.getAttribute("aria-pressed"));

describe("LanguagePicker", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dir = "";
  });
  afterEach(cleanup);

  it("renders nothing while the game offers a single language", () => {
    render(
      <LocaleProvider>
        <LanguagePicker t={en} />
      </LocaleProvider>,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("marks the language in use and moves to the one that is tapped", () => {
    render(
      <LocaleProvider defaultLocale="it">
        <LanguagePicker t={en} options={["it", "en"]} />
      </LocaleProvider>,
    );
    expect(pressed()).toEqual(["true", "false"]);
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(pressed()).toEqual(["false", "true"]);
  });
});
