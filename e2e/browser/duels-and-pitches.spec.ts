// Botta Secca, Invenzioni Assurde, Frasi Rubate and Guai a Dirlo as our players meet them: a TV and a full room of phones,
// in Italian, from the lobby to the final scores. Each phone does whatever its screen asks for.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { it } from "../../packages/i18n/src/it";
import { newPhonePage, repeat, type Phone } from "./harness";
import { assertLayout } from "./layout-check";

const NAMES = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia", "Hugo"];
/** Coins every phone puts on the first invention it may back. */
const COINS = 5;

test.use({ storageState: { cookies: [], origins: [] } });
test.setTimeout(900_000);

async function join(browser: Browser, code: string, name: string): Promise<Phone> {
  const { context, page } = await newPhonePage(browser);
  await page.goto(`/${code}`);
  await page.getByLabel(it.join.yourNameLabel).fill(name);
  await page.getByRole("button", { name: it.join.join, exact: true }).click();
  await page.getByRole("button", { name: it.avatarPicker.done }).click();
  await expect(page.getByText(it.lobby.youreIn).or(page.getByText(it.picker.youreVip)).first()).toBeVisible();
  return { name, context, page };
}

/** Fills the field called this and sends it. */
async function write(page: Page, label: string, text: string): Promise<void> {
  await page.getByLabel(label, { exact: true }).fill(text);
  await page.getByRole("button", { name: "Invia", exact: true }).click();
}

const wordsToSteal = (page: Page) => page.getByRole("group", { name: it.stolenWords.wordsToSteal }).getByRole("button");
const answers = (page: Page) => page.locator("button[aria-pressed]:enabled");
const nextVote = (page: Page) => page.getByRole("button", { name: /^Avanti ·/, disabled: false });
const passes = (page: Page) => page.getByRole("button", { name: /^Passo \(/, disabled: false });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

interface Move {
  isAsked: (page: Page) => Promise<boolean>;
  play: (page: Page, name: string) => Promise<void>;
}

const MOVES: readonly Move[] = [
  // Both writing games call their field the same; one move does for the two of them.
  { isAsked: (page) => page.getByLabel(it.snapBack.answerLabel, { exact: true }).isVisible(), play: (page, name) => write(page, it.snapBack.answerLabel, `${name} mangia sempre pane e tonno`) },
  {
    isAsked: (page) => wordsToSteal(page).first().isVisible(),
    async play(page) {
      await repeat(3, () => wordsToSteal(page).first().click());
      await button(page, it.stolenWords.send).click();
    },
  },
  { isAsked: (page) => page.getByLabel(it.pitchNight.problemLabel, { exact: true }).isVisible(), play: (page, name) => write(page, it.pitchNight.problemLabel, `${name} russa troppo`) },
  {
    isAsked: (page) => button(page, it.pitchNight.cantDraw).isVisible(),
    async play(page, name) {
      await page.getByPlaceholder(it.pitchNight.nameLabel).fill(`Turbo ${name}`);
      await button(page, it.pitchNight.cantDraw).click();
    },
  },
  { isAsked: (page) => button(page, it.pitchNight.finishPitch).isVisible(), play: (page) => button(page, it.pitchNight.finishPitch).click() },
  {
    isAsked: (page) => button(page, it.pitchNight.invest).isVisible(),
    async play(page) {
      const add = page.getByRole("button", { name: it.pitchNight.add.replace(" {name}", "") }).first();
      await repeat(COINS, () => add.click());
      await button(page, it.pitchNight.invest).click();
    },
  },
  // Guai a Dirlo: the speaker spends every pass, then has each word guessed; the other team calls whatever it can.
  { isAsked: (page) => button(page, it.tongueTied.start).isVisible(), play: (page) => button(page, it.tongueTied.start).click() },
  { isAsked: (page) => passes(page).isVisible(), play: (page) => passes(page).click() },
  { isAsked: (page) => button(page, it.tongueTied.guessedIt).isVisible(), play: (page) => button(page, it.tongueTied.guessedIt).click() },
  { isAsked: (page) => button(page, it.tongueTied.caught).isVisible(), play: (page) => button(page, it.tongueTied.caught).click() },
  // Every reveal, once this phone may vote it on.
  { isAsked: (page) => nextVote(page).isVisible(), play: (page) => nextVote(page).click() },
  { isAsked: async (page) => (await answers(page).count()) === 2, play: (page) => answers(page).first().click() },
];

/** Plays one phone until the game is over. A screen may move on under a tap: the next look catches up. */
async function play(phone: Phone, isOver: () => boolean): Promise<void> {
  const { page, name } = phone;
  if (isOver()) return;
  const asked = await Promise.all(MOVES.map((move) => move.isAsked(page)));
  await MOVES[asked.indexOf(true)]?.play(page, name).catch(() => undefined);
  await page.waitForTimeout(200);
  await play(phone, isOver);
}

/** Holds every screen of the TV this game must show, in order, to the layout rules. */
async function watch(tv: Page, title: string, screens: readonly string[]): Promise<void> {
  const [text, ...rest] = screens;
  if (text === undefined) return;
  await expect(tv.getByText(text, { exact: true }).first()).toBeVisible({ timeout: 120_000 });
  await assertLayout(tv, "tv", `${title}: ${text}`);
  await tv.screenshot({ path: test.info().outputPath(`tv-${rest.length}.png`) });
  await watch(tv, title, rest);
}

const GAMES = [
  { title: it.snapBack.title, screens: [it.snapBack.writeTitle, it.duel.votesAreIn] },
  { title: it.pitchNight.title, screens: [it.pitchNight.problemTitle, it.pitchNight.drawTitle, it.pitchNight.theProblem, it.pitchNight.investTitle, it.pitchNight.winner] },
  { title: it.stolenWords.title, screens: [it.stolenWords.collectTitle, it.stolenWords.composeTitle, it.duel.votesAreIn] },
  // The teams show before a turn and after it, never during.
  { title: it.tongueTied.title, screens: [it.tongueTied.teams.first, it.tongueTied.passesLeft, it.tongueTied.teams.second] },
];

for (const { title, screens } of GAMES) {
  test(`eight phones play ${title} to the final scores`, async ({ page: tv, browser }) => {
    await tv.goto("/");
    await tv.getByRole("button", { name: it.landing.startRoom }).click();
    await tv.waitForURL(/\/host\/[A-Z]{4}$/);
    const code = tv.url().split("/").pop() ?? "";
    const vip = await join(browser, code, NAMES[0] ?? "");
    const phones = [vip, ...(await Promise.all(NAMES.slice(1).map((name) => join(browser, code, name))))];
    for (const { page } of phones) page.setDefaultTimeout(3000);
    await vip.page.locator("button[aria-pressed]").filter({ hasText: title }).click();
    await vip.page.getByRole("button", { name: it.picker.startNamedGame.replace("{game}", title) }).click();

    // Nobody writes before the TV has caught up, or its first screen would be gone unseen.
    await expect(tv.getByText(screens[0] ?? title, { exact: true }).first()).toBeVisible({ timeout: 60_000 });
    let over = false;
    const playing = Promise.all(phones.map((phone) => play(phone, () => over)));
    try {
      await watch(tv, title, screens);
      await expect(tv.getByText(it.results.finalScores).first()).toBeVisible({ timeout: 600_000 });
    } finally {
      over = true;
      await playing;
    }
    await Promise.all(phones.map((phone) => phone.context.close()));
  });
}
