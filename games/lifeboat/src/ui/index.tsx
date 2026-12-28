// Lifeboat game UI: TV Host and Phone screens.
import type { GameUi } from "@opg/ui";
import type { LifeboatAction, LifeboatHostView, LifeboatPlayerView } from "../state";
import { lifeboatAwardCopy } from "./award-copy";
import { Host } from "./Host";
import { Phone } from "./Phone";

export const lifeboatUi: GameUi<LifeboatHostView, LifeboatPlayerView, LifeboatAction> = { Host, Phone, awardCopy: lifeboatAwardCopy };
