// The race to the lifeboat as one stretch of sea: sharks behind, buoys counting down, the boat at the end.
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Card } from "@opg/ui";
import { useLocale } from "@opg/i18n";
import type { LifeboatHostView } from "../state";
import { CrewFace, WATER } from "./Crew";

const HEIGHT = 208;
/** How much of the width is sea, in percent. The boat has the rest. */
const SEA_WIDTH = 78;
const FACE = 54;
const FACES_PER_ROW = 4;
const INK = { stroke: "#2b2b2b", strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Lifeboat({ label }: { label: string }) {
  return (
    <div style={{ position: "absolute", right: 18, bottom: 6, width: 330, height: 84 }}>
      <svg viewBox="0 0 330 84" aria-hidden="true" style={{ display: "block", width: "100%", height: "100%" }}>
        <path d="M6 8h318q-10 66-60 70H66Q16 74 6 8z" fill="#ffbe7a" {...INK} />
        <path d="M10 24h310" fill="none" {...INK} />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 31, textAlign: "center", fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}>{label}</div>
    </div>
  );
}

/** One stop on the way, with how many are left to the boat. */
function Buoy({ left, count }: { left: string; count: number }) {
  return (
    <div style={{ position: "absolute", left, bottom: 10, width: 252, display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: "none", width: 48, height: 48, borderRadius: "50%", border: "4px solid var(--opg-ink)", background: "var(--opg-card)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 700 }}>{count}</div>
      <svg viewBox="0 0 180 24" width={180} height={24} aria-hidden="true">
        <path d="M4 12h150M142 4l14 8-14 8" fill="none" {...INK} strokeDasharray="14 12" />
      </svg>
    </div>
  );
}

interface Spot {
  id: PlayerId;
  step: number;
  slot: number;
}

/** Where everybody is, and which place they take among those on the same stop. */
function spotsOf({ playerIds, steps, goal }: LifeboatHostView): Spot[] {
  const taken = new Map<number, number>();
  return playerIds.map((id) => {
    const step = Math.min(steps[id] ?? 0, goal);
    const slot = taken.get(step) ?? 0;
    taken.set(step, slot + 1);
    return { id, step, slot };
  });
}

export function Race({ view, players }: { view: LifeboatHostView; players: PlayerSummary[] }) {
  const { t } = useLocale();
  const { goal, sharks, doneIds } = view;
  const stopLeft = (step: number) => `${(step * SEA_WIDTH) / goal}%`;
  return (
    <Card variant="M" background={WATER} style={{ position: "relative", height: HEIGHT, padding: 0, boxSizing: "border-box" }}>
      {Array.from({ length: goal }, (_, step) => <Buoy key={step} left={`calc(${stopLeft(step)} + 18px)`} count={goal - step} />)}
      <Lifeboat label={t.lifeboat.boatZone} />
      {spotsOf(view).map(({ id, step, slot }) => (
        <div
          key={id}
          style={{
            position: "absolute",
            left: `calc(${stopLeft(step)} + ${22 + (slot % FACES_PER_ROW) * (FACE + 8)}px)`,
            top: 12 + Math.floor(slot / FACES_PER_ROW) * (FACE + 6),
            transition: "left 1.2s ease-in-out, top 1.2s ease-in-out",
          }}
        >
          <CrewFace id={id} size={FACE} isShark={sharks.includes(id)} isDone={doneIds.includes(id)} players={players} />
        </div>
      ))}
    </Card>
  );
}
