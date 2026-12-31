// Sharing out five coins, one tap at a time, before they go in for good.
import { useRef, useState } from "react";
import { Button, Card, DoodleView, fitTextSize, Marker, PINNED_BAR_STYLE, PRESSABLE_CLASS, usePinnedBarScrollPadding, type ServerClock } from "@opg/ui";
import { format, pickPluralByCount, useLocale } from "@opg/i18n";
import { TOKENS, type Offer } from "../state";

const STEP = { width: 48, height: 48, background: "var(--opg-card)", border: "3px solid var(--opg-ink)", borderRadius: "50%", color: "var(--opg-ink)", fontSize: 28, fontWeight: 700, lineHeight: 1 } as const;

/** What a name has to itself on the narrowest phone we draw for. */
const NAME_WIDTH = 264;

const THUMBNAIL = 92;

interface OfferRowProps {
  offer: Offer;
  clock: ServerClock;
  count: number;
  canAdd: boolean;
  onChange: (by: 1 | -1) => void;
}

function OfferRow({ offer, clock, count, canAdd, onChange }: OfferRowProps) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const name = offer.name === "" ? copy.unnamed : offer.name;
  return (
    <Card variant="M" background={count > 0 ? "var(--opg-highlight-soft)" : undefined} style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4 }}>
      <Marker size={fitTextSize(name, { max: 24, min: 18, widthPx: NAME_WIDTH })} style={{ lineHeight: 1.15, overflowWrap: "anywhere" }}>{name}</Marker>
      <div style={{ fontSize: 16, lineHeight: 1.25, overflowWrap: "anywhere" }}>{offer.problem}</div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        {offer.thumbnail === null ? <div /> : (
          <DoodleView doodle={offer.thumbnail} size={THUMBNAIL} label={name} clock={clock} style={{ flex: "none", boxSizing: "border-box", border: "2px solid var(--opg-ink)", borderRadius: 10, background: "var(--opg-paper)" }} />
        )}
        {offer.isMine ? (
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--opg-ink-secondary)" }}>{copy.mine}</div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" className={`opg-reset ${PRESSABLE_CLASS}`} style={STEP} disabled={count === 0} aria-label={format(copy.remove, { name })} onClick={() => onChange(-1)}>−</button>
            <div style={{ minWidth: 22, textAlign: "center", fontSize: 24, fontWeight: 700 }}>{count}</div>
            <button type="button" className={`opg-reset ${PRESSABLE_CLASS}`} style={STEP} disabled={!canAdd} aria-label={format(copy.add, { name })} onClick={() => onChange(1)}>+</button>
          </div>
        )}
      </div>
    </Card>
  );
}

export function PhoneInvest({ offers, clock, onInvest }: { offers: readonly Offer[]; clock: ServerClock; onInvest: (tokens: number[]) => void }) {
  const { t } = useLocale();
  const copy = t.pitchNight;
  const [tokens, setTokens] = useState<readonly number[]>(() => offers.map(() => 0));
  const barRef = useRef<HTMLDivElement>(null);
  usePinnedBarScrollPadding(true, barRef);
  const left = TOKENS - tokens.reduce((sum, count) => sum + count, 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Marker size={28} level={1}>{copy.investTitle}</Marker>
      {offers.map((offer) => (
        <OfferRow
          key={offer.slot}
          offer={offer}
          clock={clock}
          count={tokens[offer.slot] ?? 0}
          canAdd={left > 0}
          onChange={(by) => setTokens(tokens.map((count, slot) => (slot === offer.slot ? count + by : count)))}
        />
      ))}
      <div ref={barRef} style={{ ...PINNED_BAR_STYLE, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
        <div style={{ flex: "1 1 0", fontSize: 18, fontWeight: 700 }} aria-live="polite">{format(pickPluralByCount(left, copy.tokensLeft), { count: left })}</div>
        <Button disabled={left === TOKENS} onClick={() => onInvest([...tokens])}>{copy.invest}</Button>
      </div>
    </div>
  );
}
