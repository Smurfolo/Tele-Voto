// Which line the captain has for the moment on screen.
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { format, type FormatParams, type Locale } from "@opg/i18n";
import { playerName } from "@opg/ui";
import type { LifeboatHostView } from "../state";
import { CAPTAIN_LINES, type CaptainMoment } from "./captain-lines";

interface Remark {
  moment: CaptainMoment;
  params?: FormatParams;
}

type NameOf = (id: PlayerId | undefined) => string;

function onQuestion({ isRace, questionNumber }: LifeboatHostView): Remark {
  if (isRace) return { moment: questionNumber === 1 ? "raceStart" : "race" };
  return { moment: questionNumber === 1 ? "welcome" : "question" };
}

/** A wrong option at least half the room, and never just one player, fell for. */
function herdOption({ picks, options, correct, playerIds }: LifeboatHostView): string | undefined {
  const votesFor = (index: number) => playerIds.filter((id) => picks?.[id] === index).length;
  return options.find((_, index) => index !== correct && votesFor(index) >= Math.max(2, playerIds.length / 2));
}

function onRaceReveal({ bites: [first] }: LifeboatHostView, nameOf: NameOf): Remark {
  if (first === undefined) return { moment: "raceReveal" };
  return { moment: "bite", params: { shark: nameOf(first.shark), prey: nameOf(first.prey) } };
}

function onReveal(view: LifeboatHostView, nameOf: NameOf): Remark {
  if (view.isRace) return onRaceReveal(view, nameOf);
  const option = herdOption(view);
  if (option !== undefined) return { moment: "herd", params: { option } };
  if (view.fallen.length > 1) return { moment: "manyFell" };
  if (view.fallen.length === 1) return { moment: "oneFell", params: { name: nameOf(view.fallen[0]) } };
  const isAnyoneWet = view.overboard.length + view.sharks.length > 0;
  return { moment: isAnyoneWet ? "stillWet" : "allRight" };
}

function onRescue({ turned, saboteurs, rescued, overboard, mood }: LifeboatHostView, nameOf: NameOf): Remark {
  if (turned.length > 0) return { moment: "shark", params: { name: nameOf(turned[0]) } };
  if (saboteurs.length > 0) return { moment: "traitor", params: { name: nameOf(saboteurs[mood % saboteurs.length]) } };
  if (rescued.length === 0) return { moment: "noneUp" };
  return { moment: overboard.length === 0 ? "allUp" : "someUp" };
}

const REMARKS = {
  question: onQuestion,
  reveal: onReveal,
  challenge: onQuestion,
  rescue: onRescue,
  boat: (): Remark => ({ moment: "boat" }),
} satisfies Record<LifeboatHostView["phase"], (view: LifeboatHostView, nameOf: NameOf) => Remark>;

/** One line after another from the pool, starting somewhere new each game. */
export function captainLine(view: LifeboatHostView, players: PlayerSummary[], locale: Locale, someone: string): string {
  const nameOf: NameOf = (id) => (id === undefined ? someone : playerName(players, id, someone));
  const { moment, params = {} } = REMARKS[view.phase](view, nameOf);
  const lines: readonly string[] = CAPTAIN_LINES[locale][moment];
  return format(lines[(view.mood + view.questionIndex) % lines.length] ?? "", params);
}
