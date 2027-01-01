import type { AnyGame } from "@opg/sdk";
import { doodleBluff } from "@opg/game-doodle-bluff";
import { imposter } from "@opg/game-imposter";
import { mostLikelyTo } from "@opg/game-most-likely-to";
import { pitchNight } from "@opg/game-pitch-night";
import { realOrNah } from "@opg/game-real-or-nah";
import { sketchPhone } from "@opg/game-sketch-phone";
import { snapBack } from "@opg/game-snap-back";
import { lifeboat } from "@opg/game-lifeboat";
import { stolenWords } from "@opg/game-stolen-words";
import { tongueTied } from "@opg/game-tongue-tied";

/** Game registry: the first entry is the default selection for a new room. */
export const GAMES: AnyGame[] = [imposter, realOrNah, mostLikelyTo, doodleBluff, sketchPhone, snapBack, pitchNight, stolenWords, lifeboat, tongueTied];
