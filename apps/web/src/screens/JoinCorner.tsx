// The QR code once the lobby has moved on: whoever turns up late still has a way in from the TV.
import type { HostRoomView } from "@opg/protocol";
import { MAX_PLAYERS } from "@opg/protocol";
import { useLocale } from "@opg/i18n";
import { QrCode } from "./shared";

/** Nothing while the room is full or locked: a code that turns people away is worse than none. */
export function JoinCorner({ view }: { view: HostRoomView }) {
  const { t } = useLocale();
  if (view.locked || view.players.length >= MAX_PLAYERS) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 22, marginInlineStart: "auto" }}>
      <div style={{ fontSize: 28, lineHeight: 1.25, textAlign: "end" }}>
        <div>{t.lobby.stillJoining}</div>
        <div dir="ltr" style={{ fontWeight: 700 }}>{window.location.host}</div>
      </div>
      <div
        style={{
          flexShrink: 0,
          display: "flex",
          padding: 10,
          background: "var(--opg-card)",
          border: "4px solid var(--opg-ink)",
          borderRadius: "var(--opg-radius-m)",
        }}
      >
        <QrCode value={`${window.location.origin}/${view.code}`} size={124} />
      </div>
    </div>
  );
}
