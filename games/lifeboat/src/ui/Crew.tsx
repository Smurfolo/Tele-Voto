// Where everybody is until the race: on deck, in the water, or among the sharks.
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Avatar, Card, Icon, playerAvatar, playerName } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { LifeboatHostView } from "../state";

export const WATER = "#cfe3f7";

interface Zone {
  key: string;
  label: string;
  ids: PlayerId[];
  isWater: boolean;
}

function Fin() {
  return (
    <svg width={34} height={30} viewBox="0 0 34 30" aria-hidden="true" style={{ position: "absolute", left: -10, top: -10 }}>
      <path d="M3 27Q10 6 27 3q-4 12 4 24z" fill="#7d8b99" stroke="#2b2b2b" strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
}

interface CrewFaceProps {
  id: PlayerId;
  size: number;
  isDone: boolean;
  isShark: boolean;
  players: PlayerSummary[];
}

export function CrewFace({ id, size, isDone, isShark, players }: CrewFaceProps) {
  const { t } = useLocale();
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <Avatar id={playerAvatar(players, id)} size={size} alt={format(t.kit.playerAvatarAlt, { name: playerName(players, id, t.common.someone) })} />
      {isShark ? <Fin /> : null}
      {isDone ? (
        <div style={{ position: "absolute", right: -10, bottom: -6, padding: 2, borderRadius: "50%", background: "var(--opg-card)", border: "3px solid var(--opg-ink)", display: "flex" }}>
          <Icon name="check" size={24} color="var(--opg-marker)" />
        </div>
      ) : null}
    </div>
  );
}

function useZones(view: LifeboatHostView): Zone[] {
  const { t } = useLocale();
  const copy = t.lifeboat;
  const { playerIds, overboard, sharks } = view;
  const zones = [
    { key: "deck", label: copy.onDeck, ids: playerIds.filter((id) => !overboard.includes(id) && !sharks.includes(id)), isWater: false },
    { key: "water", label: copy.inWater, ids: playerIds.filter((id) => overboard.includes(id)), isWater: true },
  ];
  return sharks.length === 0 ? zones : [...zones, { key: "sharks", label: copy.sharkZone, ids: [...sharks], isWater: true }];
}

export function Crew({ view, players }: { view: LifeboatHostView; players: PlayerSummary[] }) {
  const zones = useZones(view);
  // Three columns with sharks about: smaller faces.
  const size = view.sharks.length > 0 ? 60 : 76;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${zones.length}, minmax(0, 1fr))`, gap: 20 }}>
      {zones.map((zone, index) => (
        <Card
          key={zone.key}
          variant={index % 2 === 0 ? "M" : "Malt"}
          background={zone.isWater ? WATER : "var(--opg-highlight-soft)"}
          style={{ minHeight: 160, padding: "14px 18px", boxSizing: "border-box" }}
        >
          <div style={{ fontSize: 30, fontWeight: 700 }}>{zone.label}</div>
          <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 14 }}>
            {zone.ids.map((id) => <CrewFace key={id} id={id} size={size} isShark={view.sharks.includes(id)} isDone={view.doneIds.includes(id)} players={players} />)}
          </div>
        </Card>
      ))}
    </div>
  );
}
