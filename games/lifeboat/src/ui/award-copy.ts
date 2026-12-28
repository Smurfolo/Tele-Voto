// Turns a Lifeboat award id into words for the finale.
import { format, type Dictionary } from "@opg/i18n";
import type { Award } from "@opg/protocol";

export function lifeboatAwardCopy({ id, value }: Award, t: Dictionary): { title: string; detail: string } | null {
  const copy = t.lifeboat.awards;
  switch (id) {
    case "know-it-all":
      return { title: copy.knowItAll, detail: format(copy.knowItAllDetail, { count: value }) };
    case "cat-lives":
      return { title: copy.catLives, detail: format(copy.catLivesDetail, { count: value }) };
    case "sea-dog":
      return { title: copy.seaDog, detail: format(copy.seaDogDetail, { count: value }) };
    case "jaws":
      return { title: copy.jaws, detail: format(copy.jawsDetail, { count: value }) };
    case "rope-cutter":
      return { title: copy.ropeCutter, detail: format(copy.ropeCutterDetail, { count: value }) };
    default:
      return null;
  }
}
