// Keeps a tap meant for the last card off the one that just took its place.
import { useEffect, useState } from "react";

/** The speaker only has to lift a finger: a double tap is two cards guessed otherwise. */
export const SPEAKER_SETTLE_MS = 500;
/** A whole team hears the same forbidden word, and not everybody is as quick to the button. */
export const LISTENER_SETTLE_MS = 1500;

/** Whether the card called `key` has been on screen for `ms`. */
export function useSettled(key: string, ms: number): boolean {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledKey(key), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return settledKey === key;
}
