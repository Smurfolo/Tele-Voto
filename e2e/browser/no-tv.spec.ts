// No-TV mode: three phone contexts and no TV page at all. Phone tabs sharing one origin
// share localStorage player tokens, so every phone here gets its own browser context.
import { expect, test } from "@playwright/test";
import {
  findVip,
  joinPhone,
  optionRows,
  startGame,
  startRoomFromPhone,
  voteNext,
  type Phone,
} from "./harness";
import {
  expectNextRoundReady,
  expectSettledAfterReload,
  playOneRoundNoTv,
} from "./no-tv";
import { assertLayout } from "./layout-check";
import { playRealOrNahNoTv } from "./real-or-nah";

async function closePhones(phones: Phone[]): Promise<void> {
  await Promise.all(phones.map((phone) => phone.context.close()));
}

test("a phone starts a room and two more join by typing the code", async ({
  browser,
}) => {
  const { code, starter } = await startRoomFromPhone(browser, "Ava");
  await expect(starter.page.getByText(`Room ${code}`)).toBeVisible();

  const [ben, cleo] = await Promise.all([
    joinPhone(browser, code, "Ben"),
    joinPhone(browser, code, "Cleo"),
  ]);
  await expect(ben.page.getByText("You're in!")).toBeVisible();
  await expect(cleo.page.getByText("You're in!")).toBeVisible();
  await expect(starter.page.getByText("You're the VIP")).toBeVisible();
  await assertLayout(starter.page, "phone", "no-tv lobby (VIP)");
  await assertLayout(ben.page, "phone", "no-tv lobby (joined)");

  await closePhones([starter, ben, cleo]);
});

test("three phones play a full round of Most Likely To with no TV page open", async ({
  browser,
}) => {
  const { code, starter } = await startRoomFromPhone(browser, "Ava");
  const [ben, cleo] = await Promise.all([
    joinPhone(browser, code, "Ben"),
    joinPhone(browser, code, "Cleo"),
  ]);
  const phones = [starter, ben, cleo];
  const vip = await findVip(phones);
  await startGame(vip.page, "Most Likely To");

  // The rejoin path: every phone carries the room code in-game, not just in the lobby.
  await Promise.all(
    phones.map(async (phone) => {
      await expect(
        phone.page.getByRole("button", { name: /Lock in vote/ }),
      ).toBeVisible({ timeout: 45_000 });
      await expect(phone.page.getByText(`Room ${code}`)).toBeVisible();
    }),
  );

  await playOneRoundNoTv(phones);
  await voteNext(phones);
  await expectNextRoundReady(phones[0] ?? starter);

  await closePhones(phones);
});

test("a phone reloads mid-reveal and lands on the settled state", async ({
  browser,
}) => {
  const { code, starter } = await startRoomFromPhone(browser, "Ava");
  const [ben, cleo] = await Promise.all([
    joinPhone(browser, code, "Ben"),
    joinPhone(browser, code, "Cleo"),
  ]);
  const phones = [starter, ben, cleo];
  const vip = await findVip(phones);
  await startGame(vip.page, "Most Likely To");

  await Promise.all(
    phones.map((phone) =>
      expect(
        phone.page.getByRole("button", { name: /Lock in vote/ }),
      ).toBeVisible({ timeout: 45_000 }),
    ),
  );
  await Promise.all(
    phones.map(async (phone) => {
      await optionRows(phone.page).first().click();
      await phone.page.getByRole("button", { name: /Lock in vote/ }).click();
    }),
  );

  const reloaded = ben;
  await expect(reloaded.page.getByTestId("stage-verdict-stamp")).toBeVisible({
    timeout: 45_000,
  });
  await expectSettledAfterReload(reloaded);

  await closePhones(phones);
});

test("Lifeboat shows disabled with its reason, read the same by every phone", async ({
  browser,
}) => {
  const { code, starter } = await startRoomFromPhone(browser, "Ava");
  const [ben, cleo] = await Promise.all([
    joinPhone(browser, code, "Ben"),
    joinPhone(browser, code, "Cleo"),
  ]);
  const phones = [starter, ben, cleo];
  const vip = await findVip(phones);

  await vip.page
    .locator("button[aria-pressed]")
    .filter({ hasText: "Lifeboat" })
    .click();
  await expect(
    vip.page
      .locator("button[aria-pressed]")
      .filter({ hasText: "Lifeboat" })
      .getByText("Plays on a shared screen."),
  ).toBeVisible();
  await expect(
    vip.page.getByText(
      "Lifeboat plays on a shared screen. Turn that on to start it.",
    ),
  ).toBeVisible();

  const others = phones.filter((phone) => phone !== vip);
  await Promise.all(
    others.map((phone) =>
      expect(phone.page.getByText("Plays on a shared screen.")).toBeVisible(),
    ),
  );
  await assertLayout(vip.page, "phone", "no-tv Lifeboat disabled (VIP)");
  const other = others[0];
  if (other) await assertLayout(other.page, "phone", "no-tv Lifeboat disabled (non-VIP)");

  await closePhones(phones);
});

test("three phones play a full Real or Nah game with no TV page open", async ({ browser }) => {
  test.setTimeout(600_000);
  const { code, starter } = await startRoomFromPhone(browser, "Ava");
  const phones = [starter, ...(await Promise.all(["Ben", "Cleo"].map((name) => joinPhone(browser, code, name))))];
  const vip = await findVip(phones);
  await startGame(vip.page, "Real or Nah");
  await playRealOrNahNoTv(phones);
  await Promise.all(phones.map(({ page }) => expect(page.getByText("Final scores").first()).toBeVisible({ timeout: 60_000 })));
  await closePhones(phones);
});
