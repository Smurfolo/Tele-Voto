import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { en, LocaleProvider } from "@opg/i18n";
import { LanguagePicker } from "./LanguagePicker";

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
});
