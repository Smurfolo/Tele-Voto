// The TV after a challenge, and at the very end: who is out of the water and who is not.
import { useEffect, type ReactNode } from "react";
import type { PlayerId } from "@opg/protocol";
import { Avatar, Card, Icon, Marker, playerAvatar, playerName, playerNames, useCue, type CueId } from "@opg/ui";
import { format, useLocale, type Dictionary } from "@opg/i18n";
import { attemptText } from "./common";
import type { Attempt, ChallengeType, LifeboatHostView } from "../state";
import { WATER } from "./Crew";
import type { HostProps } from "./Host";
import { Captain } from "./Ship";

interface Tile {
  id: PlayerId;
  isSafe: boolean;
  status: string;
  detail: string | null;
}

interface OutcomeProps extends Pick<HostProps, "room"> {
  title: string;
  tiles: Tile[];
  footer: ReactNode;
  cue: CueId;
}

function Outcome({ title, tiles, footer, cue, room }: OutcomeProps) {
  const { t } = useLocale();
  const play = useCue();
  useEffect(() => {
    play(cue);
  }, [cue, play]);
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
      <Marker size={68} level={1} style={{ textAlign: "center", lineHeight: 1.2 }}>{title}</Marker>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 24 }}>
        {tiles.map(({ id, isSafe, status, detail }) => {
          const name = playerName(room.players, id, t.common.someone);
          return (
            <Card
              key={id}
              variant="M"
              background={isSafe ? "var(--opg-highlight-soft)" : WATER}
              style={{ width: 420, boxSizing: "border-box", padding: "18px 14px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}
            >
              <Avatar id={playerAvatar(room.players, id)} size={92} alt={format(t.kit.playerAvatarAlt, { name })} />
              <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1, overflowWrap: "anywhere" }}>{name}</div>
              {detail === null ? null : <div style={{ fontSize: 34, fontWeight: 700 }}>{detail}</div>}
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 30, fontWeight: 700 }}>
                {isSafe ? <Icon name="check" size={30} color="var(--opg-done)" /> : null}
                {status}
              </div>
            </Card>
          );
        })}
      </div>
      {footer}
    </div>
  );
}

function rescueTitle(t: Dictionary, type: ChallengeType, target: Attempt): string {
  const titles = { ropes: t.lifeboat.cutRope, crates: t.lifeboat.sharkCrates, steady: t.lifeboat.steadyGoal };
  const isTitled = type === "ropes" || type === "crates" || type === "steady";
  return format(isTitled ? titles[type] : t.lifeboat.itWas, { answer: attemptText(t, type, target) });
}

function rescueStatus(t: Dictionary, { rescued, turned }: LifeboatHostView, id: PlayerId): string {
  if (rescued.includes(id)) return t.lifeboat.backAboard;
  return turned.includes(id) ? t.lifeboat.nowShark : t.lifeboat.staysIn;
}

export function HostRescue({ view, room }: HostProps) {
  const { t } = useLocale();
  const { challenge, attempts, target, rescued } = view;
  if (challenge === null) return null;
  const swimmers = view.playerIds.filter((id) => rescued.includes(id) || view.overboard.includes(id) || view.turned.includes(id));
  const triedBy = (id: PlayerId) => {
    const attempt = attempts?.[id];
    return attempt === undefined ? t.lifeboat.noTry : attemptText(t, challenge.type, attempt);
  };
  return (
    <Outcome
      title={rescueTitle(t, challenge.type, target ?? [])}
      tiles={swimmers.map((id) => ({ id, isSafe: rescued.includes(id), status: rescueStatus(t, view, id), detail: triedBy(id) }))}
      footer={
        <>
          {view.saboteurs.length === 0 ? null : (
            <div style={{ fontSize: 34, fontWeight: 700, textAlign: "center", lineHeight: 1.2 }}>
              {format(t.lifeboat.sabotagedBy, { names: playerNames(room.players, view.saboteurs, t.common.someone) })}
            </div>
          )}
          <Captain view={view} room={room} centered />
        </>
      }
      cue={rescueCue(view)}
      room={room}
    />
  );
}

function rescueCue({ turned, rescued }: LifeboatHostView): CueId {
  if (turned.length > 0) return "buzzer";
  return rescued.length > 0 ? "pop" : "slam";
}

function boatStatus(t: Dictionary, { saved, sharks }: LifeboatHostView, id: PlayerId): string {
  if (saved.includes(id)) return t.lifeboat.saved;
  return sharks.includes(id) ? t.lifeboat.staysShark : t.lifeboat.swimsHome;
}

export function HostBoat({ view, room }: HostProps) {
  const { t } = useLocale();
  const tiles = view.playerIds.map((id) => ({ id, isSafe: view.saved.includes(id), status: boatStatus(t, view, id), detail: null }));
  return <Outcome title={t.lifeboat.boatTitle} tiles={tiles} footer={<Captain view={view} room={room} centered />} cue="fanfare" room={room} />;
}
