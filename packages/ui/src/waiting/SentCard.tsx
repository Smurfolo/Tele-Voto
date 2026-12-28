// A phone with nothing left to do in this phase: what is in, and what everyone waits for.
import { useLocale } from "@opg/i18n";
import { Icon } from "../Icon";
import { Card, Marker } from "../primitives";

export function SentCard({ title, detail }: { title?: string; detail?: string }) {
  const { t } = useLocale();
  return (
    <Card variant="M" tilt={0.8} style={{ padding: "24px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
      <Icon name="check" size={40} color="var(--opg-marker)" />
      <Marker size={30} level={1}>{title ?? t.duel.sent}</Marker>
      <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{detail ?? t.duel.waitForOthers}</div>
    </Card>
  );
}
