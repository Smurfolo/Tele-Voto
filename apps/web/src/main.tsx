import { hasFlexGap, spaceFlexItems } from "./flex-gaps";
import { supportOlderBrowsers } from "./older-browsers";

supportOlderBrowsers();
if (!hasFlexGap()) spaceFlexItems(document.body);
// Imported only now: modules imported at the top would run before the line above, and some of the
// app's need what it adds as soon as they load.
void import("./start");
