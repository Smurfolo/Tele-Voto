// Every player's vote to move past a reveal, pinned under the game it moves on: half the room is
// enough. design/PhoneNoTvRevealNext.dc.html.
import type { CSSProperties, ReactNode } from "react";
import type { NextVotes, PlayerId } from "@opg/protocol";
import type { ServerClock } from "@opg/ui";
import { Button, Icon, useMoment } from "@opg/ui";
import { format, useLocale } from "@opg/i18n";
import type { Dictionary } from "@opg/i18n";
import { usePendingUntil } from "./use-pending-until";

const LANDED = [{ id: "landed", atMs: 0 }];

const BAR_STYLE: CSSProperties = {
  // Its frame gives this height up (`.opg-next-frame` in styles.css), so on a game that fits the
  // screen the bar sits under it. A longer one scrolls behind it, as behind the Start button.
  // The reaction buttons, when the reveal has them, are pinned below it.
  position: "sticky",
  bottom: "var(--opg-reactions-h, 0px)",
  zIndex: 2,
  boxSizing: "border-box",
  minHeight: "var(--opg-next-bar-h)",
  maxWidth: 480,
  margin: "0 auto",
  padding: "10px 18px 12px",
  background: "var(--opg-paper)",
};

/** One vote is all it takes when one is needed, so there is nothing to count. */
function nextLabel(t: Dictionary, votes: NextVotes | null, voted: boolean): string {
  if (votes === null || votes.needed < 2) return t.picker.next;
  return format(voted ? t.picker.nextVoted : t.picker.nextVotes, { votes: votes.playerIds.length, needed: votes.needed });
}

interface NextBarProps {
  nextAt: number;
  votes: NextVotes | null;
  me: PlayerId;
  clock: ServerClock;
  settledBy: string;
  onNext: () => void;
}

/** Holds its place from the start of the reveal, so nothing jumps when the button arrives. */
function NextBar({ nextAt, votes, me, clock, settledBy, onNext }: NextBarProps) {
  const { t } = useLocale();
  const landed = useMoment(LANDED, nextAt, clock).index >= 0;
  const [pending, trigger] = usePendingUntil(settledBy, onNext);
  const voted = pending || votes?.playerIds.includes(me) === true;
  return (
    <div className="opg-root" style={{ ...BAR_STYLE, visibility: landed ? "visible" : "hidden" }}>
      <Button fullWidth disabled={!landed || voted} onClick={trigger}>
        <span>{nextLabel(t, votes, voted)}</span>
        <Icon name={voted ? "check" : "arrow-right"} size={24} color="var(--opg-paper)" />
      </Button>
    </div>
  );
}

export interface RevealNextFrameProps {
  /** When the reveal's main beat lands, or null when there is nothing for this phone to move on. */
  nextAt: number | null;
  /** The vote so far, or null from a server that does not count one. */
  votes: NextVotes | null;
  me: PlayerId;
  clock: ServerClock;
  /** Identity of the round on screen; see `usePendingUntil`. */
  settledBy: string;
  onNext: () => void;
  children: ReactNode;
}

/** Always the same element around the game: a phase coming or going must not remount it. */
export function RevealNextFrame({ nextAt, votes, me, clock, settledBy, onNext, children }: RevealNextFrameProps) {
  return (
    <div className={nextAt === null ? undefined : "opg-next-frame"}>
      {children}
      {nextAt === null ? null : (
        <NextBar nextAt={nextAt} votes={votes} me={me} clock={clock} settledBy={settledBy} onNext={onNext} />
      )}
    </div>
  );
}
