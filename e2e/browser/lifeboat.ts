// Plays Lifeboat on real phones in Italian. The TV's own messages say what is on it, so every phone
// can do on purpose what its player would: count the fish, repeat the signals, or get it wrong.
import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { loadPacks } from "../../scripts/pack-rules.mjs";
import { it } from "../../packages/i18n/src/it";
import { lifeboatHostViewSchema, SEQUENCE_LENGTH, WAVES_EACH, type LifeboatHostView } from "../../games/lifeboat/src/state";
import { spotName, type SpotType } from "../../games/lifeboat/src/ui/common";
import { repeat, type Phone } from "./harness";

const t = it.lifeboat;
/** The spot every saboteur goes for, so that a swimmer who takes it too stays in the water. */
const TRAPPED_SPOT = 0;
const LOOK_AGAIN_MS = 150;

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** The right answer to every Italian question in one folder of packs, by its prompt. */
export function answersIn(folder: string): Map<string, string> {
  return new Map(
    loadPacks(fileURLToPath(new URL("../..", import.meta.url)))
      .filter((entry) => entry.folder === folder && entry.pack.language === "it")
      .flatMap(({ pack }) => pack.items.map((item: { prompt: string; answer: string }): [string, string] => [item.prompt, item.answer])),
  );
}

/** Everything the TV was sent of a Lifeboat game, the newest last. Call it before the TV opens its room. */
export function recordTv(tv: Page): LifeboatHostView[] {
  const views: LifeboatHostView[] = [];
  tv.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const text = String(payload);
      // The room answers a keep-alive with a bare word.
      if (!text.startsWith("{")) return;
      const message = JSON.parse(text);
      if (message.t === "state" && message.view.game?.id === "lifeboat") views.push(lifeboatHostViewSchema.parse(message.view.game.view));
    });
  });
  return views;
}

export interface Player {
  phone: Phone;
  /** Whether this player gets a question right. */
  knows: (view: LifeboatHostView) => boolean;
  /** Loses every challenge on purpose, to end up a shark. */
  isHopeless?: boolean;
}

export interface Table {
  views: readonly LifeboatHostView[];
  answers: ReadonlyMap<string, string>;
  /** The scenes looked at so far. Nobody plays one before that, or it could be gone unseen. */
  checked: ReadonlySet<string>;
  isOver: () => boolean;
}

/** One name for every screen the TV has: the phase, whether it is the race, and the challenge. */
export function sceneOf({ phase, isRace, challenge }: LifeboatHostView): string {
  return [phase, isRace ? "race" : "sea", challenge?.type ?? ""].join(" ").trim();
}

interface Turn extends Player {
  page: Page;
  view: LifeboatHostView;
  table: Table;
}

async function answer({ page, view, knows, table }: Turn): Promise<void> {
  const right = view.options.indexOf(table.answers.get(view.prompt) ?? "");
  const option = knows(view) ? right : (right + 1) % view.options.length;
  await page.locator("button[aria-pressed]:enabled").nth(option).click();
}

async function count({ page, view, isHopeless }: Turn): Promise<void> {
  const fish = view.challenge?.type === "shoal" ? view.challenge.fish.length : 0;
  await page.getByLabel(t.challenges.shoal, { exact: true }).fill(isHopeless === true ? "999" : String(fish));
  await button(page, t.send).click();
}

const SIGNAL_NAMES = [t.signalNames.triangle, t.signalNames.circle, t.signalNames.square, t.signalNames.star];

async function tapSignals({ page, view, isHopeless }: Turn): Promise<void> {
  const sequence = view.challenge?.type === "signals" ? view.challenge.sequence : [];
  let taps = 0;
  await repeat(SEQUENCE_LENGTH, () => {
    const signal = (sequence[taps] ?? 0) + (isHopeless === true ? 1 : 0);
    taps += 1;
    return button(page, SIGNAL_NAMES[signal % SIGNAL_NAMES.length] ?? "").click();
  });
}

async function holdBreath({ page, view, isHopeless }: Turn): Promise<void> {
  const targetMs = view.challenge?.type === "breath" ? view.challenge.targetMs : 0;
  await button(page, t.goUnder).click();
  await page.waitForTimeout(isHopeless === true ? 0 : targetMs);
  await button(page, t.comeUp).click();
}

/** Keeps the mouse on the ring as it swims about, until the phone says the time is up. */
async function holdOn({ page, isHopeless }: Turn): Promise<void> {
  const ring = page.locator('div[style*="dashed"]');
  const follow = async (): Promise<void> => {
    const box = await ring.boundingBox({ timeout: 500 }).catch(() => null);
    if (box === null) return;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await follow();
  };
  const start = await ring.boundingBox();
  if (start === null) return;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  if (isHopeless === true) {
    await page.waitForTimeout(200);
    await page.mouse.up();
    await ring.waitFor({ state: "detached", timeout: 15_000 });
    return;
  }
  await follow();
  await page.mouse.up();
}

/** Swimmers spread over the spots nobody sabotages; a hopeless one goes where the trap is. */
function spotFor(type: SpotType, { view, phone, isHopeless }: Turn): string {
  if (isHopeless === true) return spotName(type, TRAPPED_SPOT);
  const swimmers = view.overboard.length;
  return spotName(type, 1 + ((phone.name.codePointAt(0) ?? 0) + swimmers) % 3);
}

interface Move {
  /** What the phone shows when it asks for this. */
  asks: (page: Page) => ReturnType<Page["locator"]>;
  play: (turn: Turn) => Promise<void>;
}

const chooses = (title: string, type: SpotType, spot?: number): Move => ({
  asks: (page) => page.getByText(title, { exact: true }),
  play: (turn) => button(turn.page, spot === undefined ? spotFor(type, turn) : spotName(type, spot)).click(),
});

const MOVES: readonly Move[] = [
  { asks: (page) => page.getByText(t.tapAnswer, { exact: true }), play: answer },
  { asks: (page) => page.getByLabel(t.challenges.shoal, { exact: true }), play: count },
  { asks: (page) => page.getByText(t.challenges.signals, { exact: true }), play: tapSignals },
  { asks: (page) => button(page, t.goUnder), play: holdBreath },
  { asks: (page) => page.getByText(t.steadyDetail, { exact: true }), play: holdOn },
  chooses(t.challenges.ropes, "ropes"),
  chooses(t.challenges.crates, "crates"),
  chooses(t.cutTitle, "ropes", TRAPPED_SPOT),
  chooses(t.hideTitle, "crates", TRAPPED_SPOT),
  { asks: (page) => page.getByRole("button", { name: t.sendWave, exact: true, disabled: false }), play: ({ page }) => repeat(WAVES_EACH, () => button(page, t.sendWave).click()) },
];

/** Plays one phone until the game is over. A screen may move on under a tap: the next look catches up. */
export async function playPhone(player: Player, table: Table): Promise<void> {
  const { page } = player.phone;
  if (table.isOver()) return;
  const asked = await Promise.all(MOVES.map((move) => move.asks(page).isVisible().catch(() => false)));
  // Read after the phone, which hears of a new scene no earlier than the TV does.
  const view = table.views.at(-1);
  const move = MOVES[asked.indexOf(true)];
  if (view !== undefined && table.checked.has(sceneOf(view))) await move?.play({ ...player, page, view, table }).catch(() => undefined);
  await page.waitForTimeout(LOOK_AGAIN_MS).catch(() => undefined);
  await playPhone(player, table);
}
