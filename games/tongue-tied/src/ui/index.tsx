// Tongue Tied game UI: TV Host and Phone screens.
import type { GameUi } from "@opg/ui";
import type { TongueAction, TongueHostView, TonguePlayerView } from "../state";
import { tongueTiedAwardCopy } from "./award-copy";
import { Host } from "./Host";
import { Phone } from "./Phone";

export const tongueTiedUi: GameUi<TongueHostView, TonguePlayerView, TongueAction> = { Host, Phone, awardCopy: tongueTiedAwardCopy };
