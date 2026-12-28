// What a bot does on each screen, through the same actions a phone sends.
import type { Rng, Stroke } from "@opg/sdk";
import { TOKENS, type PitchAction, type PitchPhase, type PitchPlayerView } from "./state";

const BOT_NAMES = ["The Snoozinator", "Umbrella 3000", "Sock Radar", "Quiet Spoon", "Mega Hat"];

/** Three zigzags, each its own colour. */
function botDoodle(rng: Rng): Stroke[] {
  return [0, 1, 2].map((c) => {
    const p = [100 + rng.int(200), 200 + c * 200];
    for (let step = 0; step < 12; step += 1) p.push(40, (step % 2 === 0 ? 1 : -1) * (30 + rng.int(60)));
    return { c, d: 400, g: 100, p };
  });
}

function botDraw({ task }: PitchPlayerView, rng: Rng): PitchAction | null {
  if (task === null || task.done) return null;
  if (task.strokeCount === 0) return { type: "strokes", from: 0, strokes: botDoodle(rng) };
  return { type: "done", name: rng.pick(BOT_NAMES) };
}

function botInvest(view: PitchPlayerView, rng: Rng): PitchAction | null {
  const open = view.offers.filter((offer) => !offer.isMine);
  if (view.myInvestment !== null || open.length === 0) return null;
  const { slot } = rng.pick(open);
  return { type: "invest", tokens: view.offers.map((offer) => (offer.slot === slot ? TOKENS : 0)) };
}

const BOT_MOVES = {
  problem: (view, rng) => (view.myProblem === null && view.suggestions.length > 0 ? { type: "problem", text: rng.pick(view.suggestions) } : null),
  draw: botDraw,
  pitch: (view) => (view.isPresenter ? { type: "pitch-done", pitch: view.pitchNumber - 1 } : null),
  invest: botInvest,
  result: () => null,
} satisfies Record<PitchPhase, (view: PitchPlayerView, rng: Rng) => PitchAction | null>;

export function bot(view: PitchPlayerView, rng: Rng): PitchAction | null {
  return BOT_MOVES[view.phase](view, rng);
}
