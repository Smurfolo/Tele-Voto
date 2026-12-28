// View builders. Nothing says which option is right before the reveal, and a phone never learns
// what the TV is showing the swimmers.
import type { PlayerId } from "@opg/protocol";
import { targetOf } from "./challenges";
import { SPOT_COUNTS, type Challenge, type ChallengeType, type LifeboatHostView, type LifeboatPlayerView, type LifeboatState, type QuizQuestion } from "./state";

function doneIds(state: LifeboatState): PlayerId[] {
  if (state.phase === "question") return state.playerIds.filter((id) => state.picks[id] !== undefined);
  if (state.phase === "challenge") return state.playerIds.filter((id) => state.attempts[id] !== undefined || state.sabotage[id] !== undefined);
  return [];
}

const NO_QUESTION: QuizQuestion = { id: "", prompt: "", options: [], correct: 0, source: "" };

/** Where this question sits, counted within the sinking or within the race. */
function progressIn({ questionIndex, seaCount, questions }: LifeboatState) {
  if (questionIndex < seaCount) return { isRace: false, questionNumber: questionIndex + 1, questionCount: seaCount };
  return { isRace: true, questionNumber: questionIndex - seaCount + 1, questionCount: questions.length - seaCount };
}

/** What only the reveal, and the phases after it, may say about the question. */
function answerIn(state: LifeboatState, { correct, source }: QuizQuestion) {
  if (state.phase === "question") return { correct: null, source: null, picks: null };
  return { correct, source, picks: { ...state.picks } };
}

function outcomeOf(state: LifeboatState) {
  if (state.phase !== "rescue" || state.challenge === null) return { attempts: null, target: null };
  return { attempts: { ...state.attempts }, target: [...targetOf(state.challenge)] };
}

/** Waves are felt as they come, unlike a trap, which nobody hears about until it springs. */
function wavesIn({ challenge, sabotage }: LifeboatState): number {
  return challenge?.type === "steady" ? Object.values(sabotage).flat().reduce((sum, waves) => sum + waves, 0) : 0;
}

/** Who swims, who bites and who got whom. */
function crewOf(state: LifeboatState) {
  return {
    playerIds: [...state.playerIds],
    overboard: [...state.overboard],
    sharks: [...state.sharks],
    turned: [...state.turned],
    fallen: [...state.fallen],
    bites: [...state.bites],
    saboteurs: [...state.saboteurs],
    rescued: [...state.rescued],
    saved: [...state.saved],
  };
}

function buildBase(state: LifeboatState): Omit<LifeboatHostView, "challenge"> {
  const question = state.questions[state.questionIndex] ?? NO_QUESTION;
  return {
    phase: state.phase,
    ...progressIn(state),
    questionIndex: state.questionIndex,
    prompt: question.prompt,
    options: question.options,
    ...answerIn(state, question),
    doneIds: doneIds(state),
    ...crewOf(state),
    waves: wavesIn(state),
    steps: { ...state.steps },
    goal: state.goal,
    ...outcomeOf(state),
    mood: state.mood,
    totals: { ...state.scores },
  };
}

export function buildHostView(state: LifeboatState): LifeboatHostView {
  return { ...buildBase(state), challenge: state.challenge };
}

/** How many spots a dry player chooses from. A wave has nowhere to go but the ring. */
function sabotageSpots(type: ChallengeType): number | null {
  if (type === "ropes" || type === "crates") return SPOT_COUNTS[type];
  return type === "steady" ? 1 : null;
}

export function phoneChallenge(challenge: Challenge | null): LifeboatPlayerView["challenge"] {
  if (challenge === null) return null;
  return {
    type: challenge.type,
    targetMs: challenge.type === "breath" ? challenge.targetMs : null,
    sabotage: sabotageSpots(challenge.type),
  };
}

/** A trap counts as one sabotage, a wave as one each. */
function sabotagesBy({ challenge, sabotage }: LifeboatState, playerId: PlayerId): number {
  const choice = sabotage[playerId];
  if (choice === undefined) return 0;
  return challenge?.type === "steady" ? (choice[0] ?? 0) : 1;
}

export function buildPlayerView(state: LifeboatState, playerId: PlayerId): LifeboatPlayerView {
  const isScored = state.phase !== "question" && state.phase !== "challenge";
  return {
    ...buildBase(state),
    challenge: phoneChallenge(state.challenge),
    myPick: state.picks[playerId] ?? null,
    myAttempt: state.attempts[playerId] ?? null,
    mySabotages: sabotagesBy(state, playerId),
    isOverboard: state.overboard.includes(playerId),
    myPoints: isScored ? (state.gained[playerId] ?? 0) : null,
  };
}
