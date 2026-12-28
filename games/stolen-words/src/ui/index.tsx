// Stolen Words game UI: TV Host and Phone screens.
import type { GameUi } from "@opg/ui";
import type { StolenAction, StolenHostView, StolenPlayerView } from "../state";
import { stolenWordsAwardCopy } from "./award-copy";
import { Host } from "./Host";
import { Phone } from "./Phone";

export const stolenWordsUi: GameUi<StolenHostView, StolenPlayerView, StolenAction> = { Host, Phone, awardCopy: stolenWordsAwardCopy };
