// How it went for this player, once the TV has said who won. With no TV, the results are here too.
import { anchorAt, EyesOnTv, formatPoints, Marker, MomentCard, playerAvatar, reached, useMoment } from "@opg/ui";
import { format, pickPluralByCount, useLocale } from "@opg/i18n";
import type { AvatarId } from "@opg/protocol";
import { RESULT_MS, type Offer } from "../state";
import { RESULT_BEATS } from "./common";
import type { PhoneProps } from "./Phone";
import { StageResult } from "./PhoneStage";

/** What this player's own invention took. */
function MyInvention({ offer }: { offer: Offer }) {
  const { t } = useLocale();
  const count = offer.tokens ?? 0;
  return (
    <div style={{ maxWidth: "100%", fontSize: 20, fontWeight: 700, overflowWrap: "anywhere" }}>
      {offer.name === "" ? t.pitchNight.unnamed : offer.name}: {format(pickPluralByCount(count, t.pitchNight.tokens), { count })}
    </div>
  );
}

type ResultProps = Pick<PhoneProps, "view" | "room" | "deadline" | "timerStartedAt" | "clock" | "stage">;

export function PhoneResult({ view, room, deadline, timerStartedAt, clock, stage }: ResultProps) {
  const { t } = useLocale();
  const moment = useMoment(RESULT_BEATS, anchorAt(timerStartedAt, deadline, RESULT_MS), clock);
  const isWinnerOut = reached(moment, RESULT_BEATS, "winner");
  if (stage === null) return isWinnerOut ? <MyResult view={view} avatar={playerAvatar(room.players, room.you)} /> : <EyesOnTv fill />;
  return (
    <>
      {isWinnerOut ? (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <MyResult view={view} avatar={null} />
        </div>
      ) : (
        <Marker size={30} level={1} style={{ textAlign: "center" }}>{t.duel.votesAreIn}</Marker>
      )}
      <StageResult stage={stage} players={room.players} clock={clock} isWinnerOut={isWinnerOut} live={isWinnerOut && moment.live} />
    </>
  );
}

/** The points, with the face that earned them unless the screen needs the room. */
function MyResult({ view, avatar }: Pick<PhoneProps, "view"> & { avatar: AvatarId | null }) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const mine = view.offers.find((offer) => offer.isMine);
  const points = view.myPoints ?? 0;
  return (
    <MomentCard background={points > 0 ? "var(--opg-highlight-soft)" : undefined} avatar={avatar}>
      <Marker size={38} level={1}>{points > 0 ? format(copy.youEarned, { points: formatPoints(points) }) : copy.youEarnedNothing}</Marker>
      {mine === undefined ? null : <MyInvention offer={mine} />}
    </MomentCard>
  );
}
