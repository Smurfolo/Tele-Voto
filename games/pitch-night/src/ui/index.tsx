// Pitch Night game UI: TV Host and Phone screens.
import type { GameUi } from "@opg/ui";
import type { PitchAction, PitchHostView, PitchPlayerView } from "../state";
import { pitchNightAwardCopy } from "./award-copy";
import { Host } from "./Host";
import { Phone } from "./Phone";

export const pitchNightUi: GameUi<PitchHostView, PitchPlayerView, PitchAction> = { Host, Phone, awardCopy: pitchNightAwardCopy };
