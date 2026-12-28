// How it went for this player, once the TV has said who won.
import { anchorAt, Card, EyesOnTv, formatPoints, Marker, reached, useMoment, type Beat } from "@opg/ui";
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
    <div style={{ fontSize: 20, fontWeight: 700, overflowWrap: "anywhere" }}>
      {offer.name === "" ? t.pitchNight.unnamed : offer.name}: {format(pickPluralByCount(count, t.pitchNight.tokens), { count })}
    </div>
  );
}

export function PhoneResult({ view, deadline, timerStartedAt, clock }: Pick<PhoneProps, "view" | "deadline" | "timerStartedAt" | "clock">) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const moment = useMoment(BEATS, anchorAt(timerStartedAt, deadline, RESULT_MS), clock);
  if (!reached(moment, BEATS, "winner")) return <EyesOnTv />;
  const mine = view.offers.find((offer) => offer.isMine);
  const points = view.myPoints ?? 0;
  return (
    <Card variant="L" tilt={-0.6} style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: 12, textAlign: "center" }}>
      <Marker size={34} level={1}>{points > 0 ? format(copy.youEarned, { points: formatPoints(points) }) : copy.youEarnedNothing}</Marker>
      {mine === undefined ? null : <MyInvention offer={mine} />}
    </Card>
  );
}
