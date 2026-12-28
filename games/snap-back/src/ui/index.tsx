// Snap Back game UI: TV Host and Phone screens.
import type { GameUi } from "@opg/ui";
import type { SnapAction, SnapHostView, SnapPlayerView } from "../state";
import { snapBackAwardCopy } from "./award-copy";
import { Host } from "./Host";
import { Phone } from "./Phone";

export const snapBackUi: GameUi<SnapHostView, SnapPlayerView, SnapAction> = { Host, Phone, awardCopy: snapBackAwardCopy };
