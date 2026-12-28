// The game as our players meet it: nothing in storage, so the app opens in Italian and the room
// deals Italian packs. A TV and eight phones play Contaballe to the final scores.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { loadPacks } from "../../scripts/pack-rules.mjs";
import { fileURLToPath } from "node:url";
import { it } from "../../packages/i18n/src/it";
import { newPhonePage, repeat, type Phone } from "./harness";
import { assertLayout } from "./layout-check";

const NAMES = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia", "Hugo"];
const FACTS_PER_GAME = 6;
const PHASE_MS = 45_000;
const t = it.realOrNah;

const ITALIAN_PROMPTS = loadPacks(fileURLToPath(new URL("../..", import.meta.url)))
  .filter(({ folder, pack }) => folder === "real-or-nah" && pack.language === "it")
  .flatMap(({ pack }) => pack.items.map((item: { prompt: string }) => item.prompt.split("____")[0].trim()));

test.use({ storageState: { cookies: [], origins: [] } });
test.setTimeout(600_000);

async function join(browser: Browser, code: string, name: string): Promise<Phone> {
  const { context, page } = await newPhonePage(browser);
  await page.goto(`/${code}`);
  await page.getByLabel(it.join.yourNameLabel).fill(name);
  await page.getByRole("button", { name: it.join.join, exact: true }).click();
  await page.getByRole("button", { name: it.avatarPicker.done }).click();
  await expect(page.getByText(it.lobby.youreIn).or(page.getByText(it.picker.youreVip)).first()).toBeVisible();
  return { name, context, page };
}

async function writeLie(phone: Phone): Promise<void> {
  await expect(phone.page.getByLabel(t.yourLie)).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(phone.page, "phone", `italian write (${phone.name})`);
  await phone.page.getByLabel(t.yourLie).fill(`balla di ${phone.name}`);
  await phone.page.getByRole("button", { name: t.submitLie }).click();
}

async function vote(phone: Phone): Promise<void> {
  await phone.page.locator("button[aria-pressed]").first().click();
  await phone.page.getByRole("button", { name: t.lockIn }).click();
}

async function playFact(tv: Page, phones: Phone[]): Promise<void> {
  await expect(tv.getByText(t.writeHeading)).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "italian write (tv)");
  const shown = await tv.locator("body").innerText();
  expect(ITALIAN_PROMPTS.some((prompt) => shown.includes(prompt)), shown).toBe(true);
  await tv.screenshot({ path: test.info().outputPath("tv-scrivi.png") });
  await Promise.all(phones.map(writeLie));
  await expect(tv.getByText(t.whichIsReal)).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "italian vote (tv)");
  await tv.screenshot({ path: test.info().outputPath("tv-vota.png") });
  await phones[0]?.page.screenshot({ path: test.info().outputPath("telefono-vota.png") });
  await Promise.all(phones.map(vote));
  await expect(tv.getByText(t.theTruthLabel)).toBeVisible({ timeout: PHASE_MS });
  await tv.screenshot({ path: test.info().outputPath("tv-verita.png") });
  await expect(tv.getByText(t.standingsLabel)).toBeVisible({ timeout: PHASE_MS });
}

test("eight phones play a full game in Italian without choosing a language", async ({ page: tv, browser }) => {
  await tv.goto("/");
  await expect(tv.locator("html")).toHaveAttribute("lang", "it");
  await tv.getByRole("button", { name: it.landing.startRoom }).click();
  await tv.waitForURL(/\/host\/[A-Z]{4}$/);
  const code = tv.url().split("/").pop() ?? "";
  await expect(tv.getByText(it.lobby.grabYourPhone)).toBeVisible();

  const vip = await join(browser, code, NAMES[0] ?? "");
  const rest = await Promise.all(NAMES.slice(1).map((name) => join(browser, code, name)));
  const phones = [vip, ...rest];
  await tv.screenshot({ path: test.info().outputPath("tv-stanza.png") });
  await vip.page.locator("button[aria-pressed]").filter({ hasText: t.title }).click();
  await vip.page.screenshot({ path: test.info().outputPath("telefono-scelta.png") });
  await vip.page.getByRole("button", { name: it.picker.startNamedGame.replace("{game}", t.title) }).click();

  await repeat(FACTS_PER_GAME, () => playFact(tv, phones));
  await expect(tv.getByText(it.results.finalScores).first()).toBeVisible({ timeout: 60_000 });
  await tv.waitForTimeout(26_000);
  await assertLayout(tv, "tv", "italian final scores (tv)");
  await tv.screenshot({ path: test.info().outputPath("tv-finale.png") });
  await Promise.all(phones.map((phone) => phone.context.close()));
});
