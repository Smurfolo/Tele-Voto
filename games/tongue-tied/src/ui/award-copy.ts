// Turns a Tongue Tied award id into words for the finale.
import { format, type Dictionary } from "@opg/i18n";
import type { Award } from "@opg/protocol";

export function tongueTiedAwardCopy({ id, value }: Pick<Award, "id" | "value">, t: Dictionary): { title: string; detail: string } | null {
  const copy = t.tongueTied.awards;
  switch (id) {
    case "golden-voice":
      return { title: copy.goldenVoice, detail: format(copy.goldenVoiceDetail, { count: value }) };
    case "sharp-ears":
      return { title: copy.sharpEars, detail: format(copy.sharpEarsDetail, { count: value }) };
    case "big-mouth":
      return { title: copy.bigMouth, detail: format(copy.bigMouthDetail, { count: value }) };
    default:
      return null;
  }
}
