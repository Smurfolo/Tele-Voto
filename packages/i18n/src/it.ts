// Italian strings. Typed as `Dictionary` (see dictionary.ts), so a missing or misspelled key is a
// TypeScript error. Phones say "tu", the TV says "voi", and no string gives a player a gender:
// "ha votato" and "ci sei", never "sei pronto" or "eliminato".
//
// One file per namespace, under `it/`, mirroring `en/`.
import type { Dictionary } from "./dictionary";
import { common } from "./it/common";
import { join } from "./it/join";
import { avatarPicker } from "./it/avatarPicker";
import { lobby } from "./it/lobby";
import { mostLikelyTo } from "./it/mostLikelyTo";
import { imposter } from "./it/imposter";
import { realOrNah } from "./it/realOrNah";
import { doodleBluff } from "./it/doodleBluff";
import { sketchPhone } from "./it/sketchPhone";
import { duel } from "./it/duel";
import { snapBack } from "./it/snapBack";
import { pitchNight } from "./it/pitchNight";
import { stolenWords } from "./it/stolenWords";
import { lifeboat } from "./it/lifeboat";
import { tongueTied } from "./it/tongueTied";
import { rules } from "./it/rules";
import { results } from "./it/results";
import { picker } from "./it/picker";
import { landing } from "./it/landing";
import { status } from "./it/status";
import { kit } from "./it/kit";
import { privacy } from "./it/privacy";

export const it: Dictionary = {
  common,
  join,
  avatarPicker,
  lobby,
  mostLikelyTo,
  imposter,
  realOrNah,
  doodleBluff,
  sketchPhone,
  duel,
  snapBack,
  pitchNight,
  stolenWords,
  lifeboat,
  tongueTied,
  rules,
  results,
  picker,
  landing,
  status,
  kit,
  privacy,
};
