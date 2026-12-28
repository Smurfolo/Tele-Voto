// The TV for Lifeboat: questions, the swimmers' challenges, and the race to the boat.
import type { ComponentProps, ReactNode } from "react";
import { PhaseEnter, TvHeader, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { LifeboatAction, LifeboatHostView, LifeboatPhase, LifeboatPlayerView } from "../state";
import { progressOf } from "./common";
import { HostChallenge } from "./HostChallenge";
import { HostBoat, HostRescue } from "./HostOutcome";
import { HostQuestion } from "./HostQuestion";
import { Sea } from "./Ship";

export type HostProps = ComponentProps<GameUi<LifeboatHostView, LifeboatPlayerView, LifeboatAction>["Host"]>;

const PHASES = {
  question: HostQuestion,
  reveal: HostQuestion,
  challenge: HostChallenge,
  rescue: HostRescue,
  boat: HostBoat,
} satisfies Record<LifeboatPhase, (props: HostProps) => ReactNode>;

export function Host(props: HostProps) {
  const { t } = useLocale();
  const { view, room } = props;
  const Phase = PHASES[view.phase];
  // A question and its reveal are one screen, so the options stay put when the answer comes out.
  const scene = view.phase === "reveal" ? "question" : view.phase;
  return (
    <div style={{ position: "relative", isolation: "isolate", height: "100%", padding: "36px 72px 32px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
      <Sea view={view} />
      <TvHeader variant="game" gameName={t.lifeboat.title} progress={progressOf(t, view)} roomCode={room.code} />
      <PhaseEnter phaseKey={`${view.questionIndex}:${scene}`}>
        <Phase {...props} />
      </PhaseEnter>
    </div>
  );
}
