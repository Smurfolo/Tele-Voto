// A full room: eight phones and a TV play Real or Nah, Doodle Bluff, Most Likely To and Sketch Phone to the final
// scores. On the way one phone reloads and another closes its tab and comes back in a new one.
import { expect, test, type Page } from "@playwright/test";
import { shownCount } from "../../games/doodle-bluff/src/state";
import { drawOneStroke } from "./doodle-bluff";
import {
  expectFinalScores,
  expectTvLobby,
  findVip,
  joinPhones,
  repeat,
  startGame,
  startRoom,
  voteNext,
  type Phone,
} from "./harness";
import { assertLayout } from "./layout-check";
import { playOneRound } from "./most-likely-to";
import { playOneFact } from "./real-or-nah";
import { playSketchPhone } from "./sketch-phone";

const NAMES = ["Ava", "Ben", "Cleo", "Dan", "Eli", "Fay", "Gus", "Hana"];
const FACTS_PER_GAME = 6;
const PROMPTS_PER_GAME = 10;
const PHASE_MS = 45_000;

test.setTimeout(600_000);

/** Closes the phone's tab and opens the room again in a new one of the same browser. */
async function reopenTab(phone: Phone, code: string): Promise<void> {
  await phone.page.close();
  phone.page = await phone.context.newPage();
  await phone.page.goto(`/${code}`);
}

async function startWithEight(phones: Phone[], game: string): Promise<{ vip: Phone; reloaded: Phone; reopened: Phone }> {
  const vip = await findVip(phones);
  const [reloaded, reopened] = phones.filter((phone) => phone !== vip);
  if (reloaded === undefined || reopened === undefined) throw new Error("missing phones");
  await startGame(vip.page, game);
  return { vip, reloaded, reopened };
}

async function expectEveryoneScored(tv: Page): Promise<void> {
  await expectFinalScores(tv);
  await Promise.all(NAMES.map((name) => expect(tv.getByText(name, { exact: true }).first()).toBeVisible()));
}

test("eight phones play a full Real or Nah game, with a reload and a reopened tab", async ({ page: tv, browser }) => {
  const code = await startRoom(tv);
  await expectTvLobby(tv, code);
  const phones = await joinPhones(browser, tv, code, NAMES);
  const { reloaded, reopened } = await startWithEight(phones, "Real or Nah");

  await expect(reloaded.page.getByLabel("Your lie")).toBeVisible({ timeout: PHASE_MS });
  await reloaded.page.reload();
  await expect(reloaded.page.getByLabel("Your lie")).toBeVisible({ timeout: PHASE_MS });
  await playOneFact(tv, phones);
  await voteNext(phones);

  await expect(reopened.page.getByLabel("Your lie")).toBeVisible({ timeout: PHASE_MS });
  await reopenTab(reopened, code);
  await expect(reopened.page.getByLabel("Your lie")).toBeVisible({ timeout: PHASE_MS });
  await repeat(FACTS_PER_GAME - 1, async () => {
    await playOneFact(tv, phones);
    await voteNext(phones);
  });

  await expectEveryoneScored(tv);
  await Promise.all(phones.map((phone) => phone.context.close()));
});

test("eight phones play a full Most Likely To game", async ({ page: tv, browser }) => {
  const code = await startRoom(tv);
  await expectTvLobby(tv, code);
  const phones = await joinPhones(browser, tv, code, NAMES);
  await startWithEight(phones, "Most Likely To");
  let prompt = 0;
  await repeat(PROMPTS_PER_GAME, async () => {
    prompt += 1;
    await expect(tv.getByText(`Prompt ${prompt} of ${PROMPTS_PER_GAME}`)).toBeVisible({ timeout: PHASE_MS });
    await playOneRound(tv, phones);
    await voteNext(phones);
  });
  await expectEveryoneScored(tv);
  await Promise.all(phones.map((phone) => phone.context.close()));
});

test("eight phones play a full Sketch Phone game", async ({ page: tv, browser }) => {
  // Eight chains, each replayed link by link and voted on.
  test.setTimeout(900_000);
  const code = await startRoom(tv);
  await expectTvLobby(tv, code);
  const phones = await joinPhones(browser, tv, code, NAMES);
  await startWithEight(phones, "Sketch Phone");
  await playSketchPhone(tv, phones, { artists: new Set(["Ava"]) });
  await expectEveryoneScored(tv);
  await Promise.all(phones.map((phone) => phone.context.close()));
});

/** Finishes this phone's one drawing: a room of eight is dealt one each. */
async function finishDrawing(phone: Phone): Promise<void> {
  await assertLayout(phone.page, "phone", `doodle-bluff drawing of eight (${phone.name})`);
  await phone.page.getByRole("button", { name: "I'm done with this one" }).click();
}

async function squiggle(phone: Phone): Promise<void> {
  await expect(phone.page.locator("canvas:visible")).toBeVisible({ timeout: PHASE_MS });
  await phone.page.getByRole("button", { name: /Can.t draw\? Send a squiggle/ }).click();
}

async function writeTitle(phone: Phone): Promise<void> {
  const own = phone.page.getByText("Your drawing — sit tight");
  await expect(phone.page.getByText("Give it a good lie").or(own)).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(phone.page, "phone", `doodle-bluff title of eight (${phone.name})`);
  if (await own.isVisible()) return;
  await phone.page.getByLabel("Your title").fill(`lie from ${phone.name}`);
  await phone.page.getByRole("button", { name: "Submit title" }).click();
}

async function vote(phone: Phone): Promise<void> {
  const own = phone.page.getByText("Pick your favourite");
  await expect(phone.page.getByText("Which title is real?").or(own)).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(phone.page, "phone", `doodle-bluff vote of eight (${phone.name})`);
  if (await own.isVisible()) return;
  await phone.page.locator("button[aria-pressed]").first().click();
  await phone.page.getByRole("button", { name: "Lock in" }).click();
}

async function playDrawing(tv: Page, phones: Phone[], vip: Phone): Promise<void> {
  await expect(tv.getByText("Who's written")).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "doodle-bluff title of eight (tv)");
  await Promise.all(phones.map(writeTitle));
  await expect(tv.getByText("Which title is real?")).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "doodle-bluff vote of eight (tv)");
  await Promise.all(phones.map(vote));
  await expect(tv.getByText("Let's see who fooled who")).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "doodle-bluff reveal of eight (tv)");
  await vip.page.getByRole("button", { name: "Skip this part" }).click();
}

test("eight phones play a full Doodle Bluff game, with a reload and a reopened tab", async ({ page: tv, browser }) => {
  const code = await startRoom(tv);
  await expectTvLobby(tv, code);
  const phones = await joinPhones(browser, tv, code, NAMES);
  const { vip, reloaded, reopened } = await startWithEight(phones, "Doodle Bluff");

  await expect(tv.getByText("Everyone is drawing")).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "doodle-bluff draw of eight (tv)");
  await drawOneStroke(reloaded.page);
  await reloaded.page.reload();
  await expect(reloaded.page.getByText(/: 1 stroke so far/)).toBeAttached({ timeout: PHASE_MS });
  await drawOneStroke(reopened.page);
  // The phone keeps its own copy of the drawing, so a new tab carries on from the same strokes: an
  // empty pad here would draw over strokes only the room can see.
  await reopenTab(reopened, code);
  await expect(reopened.page.getByText(/: 1 stroke so far/)).toBeAttached({ timeout: PHASE_MS });
  await drawOneStroke(reopened.page);
  await expect(reopened.page.getByText(/: 2 strokes so far/)).toBeAttached({ timeout: PHASE_MS });

  await Promise.all([reloaded, reopened].map(finishDrawing));
  await Promise.all(phones.filter((phone) => phone !== reloaded && phone !== reopened).map(squiggle));

  await repeat(shownCount(phones.length), () => playDrawing(tv, phones, vip));
  await expect(tv.getByText("The gallery — gone after tonight")).toBeVisible({ timeout: PHASE_MS });
  await assertLayout(tv, "tv", "doodle-bluff gallery of eight (tv)");
  await vip.page.getByRole("button", { name: "Skip this part" }).click();
  await expectEveryoneScored(tv);
  await Promise.all(phones.map((phone) => phone.context.close()));
});
