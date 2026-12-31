// The one thing a phone says while there is nothing to tap: a card as tall as the screen allows,
// so it reads at arm's length and never leaves the page half empty.
import type { ReactNode } from "react";
import type { AvatarId } from "@opg/protocol";
import { Avatar } from "../Avatar";
import { Card } from "../primitives";

export interface MomentCardProps {
  children: ReactNode;
  background?: string;
  tilt?: number;
  /** The player it is about, above the words. Decorative: the words say it all. */
  avatar?: AvatarId | null;
}

export function MomentCard({ children, background, tilt = -0.8, avatar = null }: MomentCardProps) {
  return (
    // Its lines are as wide as the card, never wider: at 200% text a long word breaks inside it.
    <Card
      variant="L"
      tilt={tilt}
      background={background}
      style={{ flexGrow: 1, padding: "28px 22px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, textAlign: "center", overflowWrap: "anywhere" }}
    >
      {avatar === null ? null : <Avatar id={avatar} size={150} style={{ alignSelf: "center" }} />}
      {children}
    </Card>
  );
}
