// How it went for this player, once the TV has said who won.
import { anchorAt, EyesOnTv, formatPoints, Marker, MomentCard, playerAvatar, reached, useMoment, type Beat } from "@opg/ui";
import { format, pickPluralByCount, useLocale } from "@opg/i18n";
import { RESULT_MS, type Offer } from "../state";
import type { PhoneProps } from "./Phone";

const BEATS: readonly Beat[] = [
  { id: "field", atMs: 0 },
  { id: "winner", atMs: 3000 },
];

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

export function PhoneResult({ view, room, deadline, timerStartedAt, clock }: Pick<PhoneProps, "view" | "room" | "deadline" | "timerStartedAt" | "clock">) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const moment = useMoment(BEATS, anchorAt(timerStartedAt, deadline, RESULT_MS), clock);
  if (!reached(moment, BEATS, "winner")) return <EyesOnTv fill />;
  const mine = view.offers.find((offer) => offer.isMine);
  const points = view.myPoints ?? 0;
  return (
    <MomentCard background={points > 0 ? "var(--opg-highlight-soft)" : undefined} avatar={playerAvatar(room.players, room.you)}>
      <Marker size={38} level={1}>{points > 0 ? format(copy.youEarned, { points: formatPoints(points) }) : copy.youEarnedNothing}</Marker>
      {mine === undefined ? null : <MyInvention offer={mine} />}
    </MomentCard>
  );
}
