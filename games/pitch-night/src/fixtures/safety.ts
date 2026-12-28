// Pitch Night's entry in the shared safety suite (@opg/sdk/safety).
import type { ProblemContent, Rng } from "@opg/sdk";
import { fullestStrokes, type GameSafety } from "@opg/sdk/safety";
import { pitchNight } from "../index";
import {
  NAME_MAX_LENGTH, pitchHostViewSchema, pitchPhaseSchema, pitchPlayerViewSchema, PROBLEM_MAX_LENGTH,
  type Invention, type PitchAction, type PitchHostView, type PitchPlayerView, type PitchState,
} from "../state";

/** The last invention, while the stage has not come to it. */
function hiddenInvention(state: PitchState): Invention | undefined {
  const last = state.inventions.length - 1;
  const isHidden = state.phase === "draw" || (state.phase === "pitch" && state.pitchIndex < last);
  return isHidden ? state.inventions[last] : undefined;
}

/** Two inventions both handed in, or both not: their inventors can trade without the list of who is done changing. */
function twoAlike({ inventions }: PitchState): Invention[] {
  const done = inventions.filter((each) => each.done);
  return (done.length >= 2 ? done : inventions.filter((each) => !each.done)).slice(0, 2);
}

/** Everything at its longest, and drawings at their caps. */
function heaviest(view: PitchPlayerView, rng: Rng): PitchAction | null {
  if (view.phase === "problem" && view.myProblem === null) return { type: "problem", text: "漢".repeat(PROBLEM_MAX_LENGTH) };
  if (view.phase !== "draw" || view.task === null || view.task.done) return pitchNight.bot(view, rng);
  const strokes = fullestStrokes(view.task.strokeCount);
  if (strokes === null) return { type: "done", name: "漢".repeat(NAME_MAX_LENGTH) };
  return { type: "strokes", from: view.task.strokeCount, strokes };
}

/** An undo, or a name on its own. */
function rarely(view: PitchPlayerView, rng: Rng): PitchAction | null {
  const { task } = view;
  if (task === null || task.done) return null;
  const name: PitchAction = { type: "name", name: rng.pick(["Wobble Hat", "Sock Radar"]) };
  if (task.strokeCount === 0) return name;
  return rng.pick<PitchAction>([{ type: "truncate", from: task.strokeCount, to: task.strokeCount - 1 }, name]);
}

const INVENTION = { shownIn: ["pitch", "invest", "result"] } as const;

export const pitchNightSafety: GameSafety<PitchState, PitchAction, PitchHostView, PitchPlayerView, ProblemContent> = {
  game: pitchNight,
  phases: pitchPhaseSchema.options,
  screens: { host: pitchHostViewSchema, player: pitchPlayerViewSchema },
  actions: {
    // A problem goes to the one player who invents for it, then to the room.
    problem: { shownIn: ["pitch", "invest", "result"], handedTo: (view, authorId) => view.task?.problemBy === authorId },
    strokes: INVENTION,
    truncate: "open",
    name: INVENTION,
    done: INVENTION,
    "pitch-done": "open",
    invest: { shownIn: ["result"] },
  },
  dealt: {
    "the problems another player is offered": {
      change: (state) => ({ ...state, suggestions: { ...state.suggestions, [state.playerIds[0] ?? ""]: ["changed"] }, suggestionIds: ["changed"] }),
      knownBy: (state) => state.playerIds.slice(0, 1),
    },
    "an invention the stage has not come to": {
      change: (state) => {
        const hidden = hiddenInvention(state);
        if (hidden === undefined) return null;
        return { ...state, inventions: state.inventions.map((each) => (each === hidden ? { ...each, problem: "changed", name: "changed" } : each)) };
      },
      knownBy: (state) => (state.phase === "draw" ? [hiddenInvention(state)?.inventorId ?? ""] : []),
    },
    "whose problem another player is solving": {
      change: (state) => (state.phase === "draw" ? { ...state, inventions: state.inventions.map((each, slot) => (slot === 0 ? { ...each, problemBy: "changed" } : each)) } : null),
      knownBy: (state) => [state.inventions[0]?.inventorId ?? ""],
    },
    "who is inventing what": {
      change: (state) => {
        const [first, second] = twoAlike(state);
        if (state.phase !== "draw" || first === undefined || second === undefined) return null;
        const trade = (each: Invention): Invention => {
          if (each === first) return { ...each, inventorId: second.inventorId };
          return each === second ? { ...each, inventorId: first.inventorId } : each;
        };
        return { ...state, inventions: state.inventions.map(trade) };
      },
      knownBy: (state) => twoAlike(state).map(({ inventorId }) => inventorId),
    },
    "who invented what is on stage": {
      change: (state) => {
        if (state.phase !== "pitch") return null;
        return { ...state, inventions: state.inventions.map((each, slot) => (slot === state.pitchIndex ? { ...each, inventorId: "changed" } : each)) };
      },
      knownBy: (state) => [state.inventions[state.pitchIndex]?.inventorId ?? ""],
    },
  },
  points: (view) => view.myPoints,
  heaviest,
  rarely,
  // The seats behind the deal: the screens name each presenter as their turn comes.
  harmless: ["ring.*"],
};
