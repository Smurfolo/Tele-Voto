// The room this screen last hosted. A TV browser that was closed reopens on the landing page, and
// typing /host/<CODE> with a remote is no way back to a party.
import { useEffect, useState } from "react";
import { getRoomInfo } from "./api";

const LAST_ROOM_KEY = "opg:last-host";

/** Remembers `code` as the room this screen hosts. */
export function rememberRoom(code: string): void {
  localStorage.setItem(LAST_ROOM_KEY, code);
}

/** The remembered room, only while this screen still holds the token that opens its stage. */
function rememberedRoom(): string | null {
  try {
    const code = localStorage.getItem(LAST_ROOM_KEY);
    return code !== null && localStorage.getItem(`opg:host:${code}`) !== null ? code : null;
  } catch {
    return null;
  }
}

/** False for a room that is gone and with no network: the page then offers a new room, as ever. */
async function isOpen(code: string): Promise<boolean> {
  try {
    return (await getRoomInfo(code)).exists;
  } catch {
    return false;
  }
}

/** The room this screen can go back to, or null while it is being checked and when there is none. */
export function useLastRoom(): string | null {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    const remembered = rememberedRoom();
    if (remembered === null) return undefined;
    let isCurrent = true;
    const check = async () => {
      if ((await isOpen(remembered)) && isCurrent) setCode(remembered);
    };
    void check();
    return () => {
      isCurrent = false;
    };
  }, []);
  return code;
}
