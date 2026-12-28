// The TV for Pitch Night: the workshop, each invention on stage, the market and the results.
import type { ComponentProps, ReactNode } from "react";
import { PhaseEnter, TvHeader, WaitingTv, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { PitchAction, PitchHostView, PitchPhase, PitchPlayerView } from "../state";
import { progressOf } from "./common";
import { HostMarket } from "./HostMarket";
import { HostPitch } from "./HostPitch";
import { HostResult } from "./HostResult";

export type HostProps = ComponentProps<GameUi<PitchHostView, PitchPlayerView, PitchAction>["Host"]>;

function Workshop({ view, room, ...timing }: HostProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const isWriting = view.phase === "problem";
  return (
    <WaitingTv
      title={isWriting ? copy.problemTitle : copy.drawTitle}
      detail={isWriting ? copy.problemDetail : copy.drawDetail}
      playerIds={view.playerIds}
      doneIds={view.doneIds}
      players={room.players}
      {...timing}
    />
  );
}

const PHASES = {
  problem: Workshop,
  draw: Workshop,
  pitch: HostPitch,
  invest: HostMarket,
  result: HostResult,
} satisfies Record<PitchPhase, (props: HostProps) => ReactNode>;

export function Host(props: HostProps) {
  const { t } = useLocale();
  const { view, room } = props;
  const Phase = PHASES[view.phase];
  return (
    <div style={{ height: "100%", padding: "44px 72px 40px", display: "flex", flexDirection: "column", gap: 28, overflow: "hidden" }}>
      <TvHeader variant="game" gameName={t.pitchNight.title} progress={progressOf(t, view)} roomCode={room.code} />
      <PhaseEnter phaseKey={`${view.phase}:${view.pitchNumber}`}>
        <Phase {...props} />
      </PhaseEnter>
    </div>
  );
}
