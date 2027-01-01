// Si Salvi Chi Sa as our players meet it: a TV and real phones, in Italian, from the lobby to the
// final scores, through all six challenges, a shark and the race to the boat.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { it } from "../../packages/i18n/src/it";
import { challengeTypeSchema, type LifeboatHostView } from "../../games/lifeboat/src/state";
import { newPhonePage, type Phone } from "./harness";
import { assertLayout } from "./layout-check";
import { answersIn, playPhone, recordTv, sceneOf, type Player, type Table } from "./lifeboat";

const NAMES = ["Anna", "Bruno", "Carla", "Dario", "Elisa", "Fabio", "Gaia", "Hugo"];
const TITLE = it.lifeboat.title;
/** Never right in the race, so the shark has somebody to catch even if one of them is a shark too. */
const STRAGGLERS = new Set(["Elisa", "Fabio", "Gaia"]);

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

/** Opens a room on the TV and seats these players, the first of them the VIP. */
async function seat(tv: Page, browser: Browser, names: readonly string[]) {
  await tv.goto("/");
  await tv.getByRole("button", { name: it.landing.startRoom }).click();
  await tv.waitForURL(/\/host\/[A-Z]{4}$/);
  const code = tv.url().split("/").pop() ?? "";
  const vip = await join(browser, code, names[0] ?? "");
  const phones = [vip, ...(await Promise.all(names.slice(1).map((name) => join(browser, code, name))))];
  for (const { page } of phones) page.setDefaultTimeout(3000);
  await vip.page.locator("button[aria-pressed]").filter({ hasText: TITLE }).click();
  return { code, vip, phones };
}

async function start(vip: Phone): Promise<void> {
  await vip.page.getByRole("button", { name: it.picker.startNamedGame.replace("{game}", TITLE) }).click();
}

interface Watched {
  tv: Page;
  /** The phones to hold to the layout rules as well; none that reloads on the way. */
  phones: readonly Phone[];
  views: readonly LifeboatHostView[];
  /** Filled in as the scenes come up. */
  checked: Set<string>;
  isOver: () => boolean;
}

/** Holds these screens to the layout rules the first time each scene comes up. */
async function watch(watched: Watched): Promise<void> {
  const { tv, phones, views, checked, isOver } = watched;
  if (isOver()) return;
  const view = views.at(-1);
  if (view !== undefined && !checked.has(sceneOf(view))) {
    const scene = sceneOf(view);
    await assertLayout(tv, "tv", `lifeboat ${scene} (tv)`);
    await tv.screenshot({ path: test.info().outputPath(`tv-${scene.replaceAll(" ", "-")}.png`) });
    await Promise.all(phones.map(({ page, name }) => assertLayout(page, "phone", `lifeboat ${scene} (${name})`)));
    checked.add(scene);
  }
  await tv.waitForTimeout(100);
  await watch(watched);
}

interface Playing extends Omit<Table, "isOver" | "checked"> {
  players: readonly Player[];
  phonesToWatch: readonly Phone[];
  /** What else goes on in the room meanwhile. */
  alongside?: () => Promise<void>;
}

/** Plays the game out on every phone, and hands back once the TV shows the final scores. */
async function playOut(tv: Page, { players, phonesToWatch, alongside, ...table }: Playing): Promise<void> {
  let over = false;
  const isOver = () => over;
  const checked = new Set<string>();
  const playing = Promise.all(players.map((player) => playPhone(player, { ...table, checked, isOver })));
  const watching = watch({ tv, phones: phonesToWatch, views: table.views, checked, isOver });
  const finished = expect(tv.getByText(it.results.finalScores).first()).toBeVisible({ timeout: 540_000 });
  try {
    await Promise.all([alongside?.(), Promise.race([watching, finished])]);
  } finally {
    over = true;
    await playing;
  }
  await watching;
}

/** The last view of each rescue: who swam, and what each of them did. */
const rescues = (views: readonly LifeboatHostView[]) =>
  views.filter(({ phase, questionIndex }, at) => phase === "rescue" && !(views[at + 1]?.phase === "rescue" && views[at + 1]?.questionIndex === questionIndex));

test("eight phones play Si Salvi Chi Sa to the final scores", async ({ page: tv, browser }) => {
  const views = recordTv(tv);
  const { vip, phones } = await seat(tv, browser, NAMES);
  const answers = answersIn("real-or-nah");
  const players = phones.map((phone, at): Player => ({
    phone,
    isHopeless: phone.name === "Hugo",
    knows: ({ isRace, questionIndex }) => {
      if (phone.name === "Hugo") return isRace;
      return isRace ? !STRAGGLERS.has(phone.name) : (at + questionIndex) % 3 !== 0;
    },
  }));
  await start(vip);
  await playOut(tv, { players, phonesToWatch: phones, views, answers });

  expect(views.every(({ prompt }) => answers.has(prompt)), "every question comes from our Italian packs").toBe(true);
  const played = rescues(views);
  expect(new Set(played.map(({ challenge }) => challenge?.type))).toEqual(new Set(challengeTypeSchema.options));
  for (const { rescued, overboard, turned, attempts, challenge } of played) {
    const swimmers = [...rescued, ...overboard, ...turned];
    expect(swimmers.filter((id) => attempts?.[id] === undefined), `everyone in the water got to try the ${challenge?.type}`).toEqual([]);
  }
  expect(played.some(({ rescued }) => rescued.length > 0), "somebody climbed back aboard").toBe(true);
  expect(views.some(({ saboteurs }) => saboteurs.length > 0), "a sabotage worked").toBe(true);
  expect(views.some(({ turned }) => turned.length > 0), "Hugo turned into a shark").toBe(true);
  expect(views.some(({ bites }) => bites.length > 0), "and bit somebody in the race").toBe(true);
  const boat = views.at(-1);
  expect(boat?.phase).toBe("boat");
  expect(boat?.saved.length).toBeGreaterThan(0);
  // The awards and the crown come first, about 25 seconds of them; every name stands in the scores after that.
  await Promise.all(NAMES.map((name) => expect(tv.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 60_000 })));
  await Promise.all(phones.map((phone) => phone.context.close()));
});

test("three phones play a quick game on general knowledge, one reloading and one coming back in a new tab", async ({ page: tv, browser }) => {
  const views = recordTv(tv);
  const { code, vip, phones } = await seat(tv, browser, NAMES.slice(0, 3));
  await vip.page.getByRole("group", { name: it.picker.length }).getByRole("button", { name: it.picker.lengthQuick }).click();
  await vip.page.getByRole("group", { name: it.picker.topic }).getByRole("button", { name: it.picker.topicCulture }).click();
  await vip.page.waitForTimeout(500);
  const [, reloads, reopens] = phones;
  if (reloads === undefined || reopens === undefined) throw new Error("three phones expected");
  const answers = answersIn("lifeboat");
  const players = phones.map((phone, at): Player => ({ phone, knows: ({ questionIndex }) => (at + questionIndex) % 3 !== 1 }));
  await start(vip);

  const interrupt = async (): Promise<void> => {
    await expect.poll(() => views.some(({ phase }) => phase === "challenge"), { timeout: 120_000 }).toBe(true);
    await reloads.page.reload();
    await expect.poll(() => views.some(({ isRace }) => isRace), { timeout: 300_000 }).toBe(true);
    await reopens.page.close();
    reopens.page = await reopens.context.newPage();
    reopens.page.setDefaultTimeout(3000);
    await reopens.page.goto(`/${code}`);
    await expect(reopens.page.getByText(TITLE).first()).toBeVisible({ timeout: 20_000 });
  };
  await playOut(tv, { players, phonesToWatch: [], views, answers, alongside: interrupt });

  expect(views.every(({ prompt }) => answers.has(prompt)), "every question is general knowledge").toBe(true);
  expect(views[0]).toMatchObject({ questionCount: 5, goal: 4 });
  const boat = views.at(-1);
  expect(boat?.phase).toBe("boat");
  expect(Object.keys(boat?.totals ?? {})).toHaveLength(3);
  await Promise.all(phones.map((phone) => phone.context.close()));
});
