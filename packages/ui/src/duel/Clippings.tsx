// An answer built from other people's words, shown as the clippings it was cut from. Once the
// authors are out, each clipping carries the face of whoever lent it.
import type { CSSProperties } from "react";
import type { PlayerId, PlayerSummary } from "@opg/protocol";
import { Avatar } from "../Avatar";
import { FxIn } from "../fx/FxIn";
import { SR_ONLY } from "../sr-only";
import { playerAvatar } from "./people";

/** Paper, tilt and type by turns, so no two neighbours look cut from the same page. */
const CUTS = [
  { background: "#ffffff", tilt: -2 },
  { background: "#f6ecd2", tilt: 1.5, fontFamily: "Georgia, 'Times New Roman', serif" },
  { background: "#e6eef7", tilt: -1 },
  { background: "#ffffff", tilt: 2, fontFamily: "Georgia, 'Times New Roman', serif" },
  { background: "#f7e3dc", tilt: -1.5 },
] as const;

const FACE = 38;
const LONG_ANSWER = 60;

/** Big enough to read across a room, and small enough for the longest answer to keep to four rows. */
function clippingSize(words: readonly string[]): number {
  return words.join(" ").length > LONG_ANSWER ? 32 : 42;
}

function cutStyle(index: number): CSSProperties {
  const { tilt, ...look } = CUTS[index % CUTS.length] ?? CUTS[0];
  return { position: "relative", padding: "3px 12px 5px 16px", border: "3px solid var(--opg-ink)", borderRadius: 4, transform: `rotate(${tilt}deg)`, maxWidth: "100%", boxSizing: "border-box", overflowWrap: "anywhere", ...look };
}

export interface ClippingsProps {
  answer: string;
  /** Whose each word was, in order; null until the room may know. */
  lentBy: readonly (PlayerId | null)[] | null;
  players: readonly PlayerSummary[];
  live: boolean;
}

export function Clippings({ answer, lentBy, players, live }: ClippingsProps) {
  const words = answer.split(" ");
  // An answer never changes once it is in, so a word's place is as good a name for it as any.
  const cuts = words.map((word, index) => ({ id: `${index}:${word}`, word, look: cutStyle(index), lender: lentBy?.[index] ?? null }));
  return (
    <div style={{ minWidth: 0 }}>
      <span style={SR_ONLY}>{answer}</span>
      <div aria-hidden="true" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 10, rowGap: 18, fontSize: clippingSize(words), fontWeight: 700, lineHeight: 1.15 }}>
        {cuts.map(({ id, word, look, lender }) => (
          <div key={id} style={look}>
            {word}
            {lender === null ? null : (
              <div style={{ position: "absolute", left: -21, top: -23 }}>
                <FxIn live={live} preset="pop">
                  <Avatar id={playerAvatar(players, lender)} size={FACE} alt="" />
                </FxIn>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
