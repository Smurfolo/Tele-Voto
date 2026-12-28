// Turns a Pitch Night award id into words for the finale.
import { format, type Dictionary } from "@opg/i18n";
import type { Award } from "@opg/protocol";

export function pitchNightAwardCopy({ id, value }: Award, t: Dictionary): { title: string; detail: string } | null {
  const copy = t.pitchNight.awards;
  switch (id) {
    case "golden-idea":
      return { title: copy.goldenIdea, detail: format(copy.goldenIdeaDetail, { count: value }) };
    case "silver-tongue":
      return { title: copy.silverTongue, detail: format(copy.silverTongueDetail, { count: value }) };
    case "all-in":
      return { title: copy.allIn, detail: copy.allInDetail };
    default:
      return null;
  }
}
