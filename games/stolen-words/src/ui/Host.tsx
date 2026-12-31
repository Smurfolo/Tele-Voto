// The TV for Stolen Words: the room hands over its words, builds with them, then the duels.
import type { ComponentProps } from "react";
import { DuelStage, WaitingTv, type GameUi } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { StolenAction, StolenHostView, StolenPlayerView } from "../state";

type HostProps = ComponentProps<GameUi<StolenHostView, StolenPlayerView, StolenAction>["Host"]>;

export function Host({ view, room, deadline, timerStartedAt, clock }: HostProps) {
  const { t } = useLocale();
  const copy = t.stolenWords;
  const timing = { deadline, timerStartedAt, clock };
  const isCollecting = view.phase === "collect";
  return (
    <DuelStage
      gameName={copy.title}
      view={view}
      room={room}
      {...timing}
      clipped
      desk={
        <WaitingTv
          title={isCollecting ? copy.collectTitle : copy.composeTitle}
          detail={isCollecting ? copy.collectDetail : copy.composeDetail}
          playerIds={view.playerIds}
          doneIds={view.doneIds}
          players={room.players}
          {...timing}
        />
      }
    />
  );
}
