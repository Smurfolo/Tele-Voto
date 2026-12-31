// A phone with nothing left to do in this phase: what is in, and what everyone waits for.
import { useLocale } from "@opg/i18n";
import { Icon } from "../Icon";
import { Marker } from "../primitives";
import { MomentCard } from "./MomentCard";

export function SentCard({ title, detail }: { title?: string; detail?: string }) {
  const { t } = useLocale();
  return (
    <MomentCard tilt={0.8}>
      <div>
        <Icon name="check" size={110} color="var(--opg-done)" />
      </div>
      <Marker size={38} level={1}>{title ?? t.duel.sent}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{detail ?? t.duel.waitForOthers}</div>
    </MomentCard>
  );
}
