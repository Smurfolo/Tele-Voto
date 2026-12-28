// The phone's own copy of a drawing, in localStorage, so a reload, a dropped socket or a closed tab does
// not lose it: a phone that comes back with an empty pad would draw on top of strokes only the
// room can see. Each game builds its own key, and the key has to name the room, the game and the
// drawing: a room plays many games, and an old drawing must never come back in a new one.
import { doodleSchema, type Doodle } from "@opg/sdk";

/** Which mirrors this phone holds: one key per line, oldest first. */
const INDEX_KEY = "opg:doodle-mirrors";
/** More than one game deals a player, so a drawing in progress is never the one dropped. */
const MAX_MIRRORS = 8;

function mirrorIndex(): string[] {
  return (window.localStorage.getItem(INDEX_KEY) ?? "").split("\n").filter((key) => key !== "");
}

/** Files `key` as the newest mirror and drops the oldest ones, which nothing else would clear. */
function keepNewest(key: string): void {
  const keys = [...mirrorIndex().filter((known) => known !== key), key];
  for (const old of keys.slice(0, -MAX_MIRRORS)) window.localStorage.removeItem(old);
  window.localStorage.setItem(INDEX_KEY, keys.slice(-MAX_MIRRORS).join("\n"));
}

/**
 * Best-effort read; null when there is nothing, or on any parse, validation or access failure
 * (a private window, or a shape from an older encoding). localStorage is client-controlled, so
 * it is parsed with the same schema the room uses.
 */
export function readDoodleMirror(key: string): Doodle | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const result = doodleSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Write before sending, so a blip between the two leaves the pad ahead of the room, not behind. */
export function writeDoodleMirror(key: string, doodle: Doodle): void {
  try {
    keepNewest(key);
    window.localStorage.setItem(key, JSON.stringify(doodle));
  } catch {
    // private window, or storage full: the drawing still lives in phone state until submit.
  }
}

/**
 * The copy a remounting pad picks up again: one holding at least everything the room has already
 * accepted. Level with the room's count is the ordinary reconnect; ahead of it is that drawing
 * plus whatever the blip swallowed. A copy behind the count is some older, shorter version, and
 * picking that up would put the pad and the room out of step for good.
 */
export function restoreDoodleMirror(key: string, ackCount: number): Doodle | undefined {
  const mirrored = readDoodleMirror(key);
  return mirrored !== null && mirrored.s.length >= ackCount ? mirrored : undefined;
}
