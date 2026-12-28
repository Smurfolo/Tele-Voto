// The TV for Snap Back: who has written what is asked, then the duels.
import type { ComponentProps } from "react";
import { DuelStage, WaitingTv, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { SnapAction, SnapHostView, SnapPlayerView } from "../state";

type HostProps = ComponentProps<GameUi<SnapHostView, SnapPlayerView, SnapAction>["Host"]>;

export function Host({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const timing = { deadline, timerStartedAt, clock };
  return (
    <DuelStage
      gameName={t.snapBack.title}
      view={view}
      room={room}
      {...timing}
      desk={<WaitingTv title={t.snapBack.writeTitle} detail={t.snapBack.writeDetail} playerIds={view.playerIds} doneIds={view.doneIds} players={room.players} {...timing} />}
    />
  );
}
