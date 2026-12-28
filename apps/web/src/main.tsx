import { hasFlexGap, spaceFlexItems } from "./flex-gaps";
import { supportOlderBrowsers } from "./older-browsers";
import { retryFetch } from "./retry-fetch";

// Before the line below adds it: Object.hasOwn came with Chromium 93.
if (!("hasOwn" in Object)) window.fetch = retryFetch(window.fetch.bind(window));
supportOlderBrowsers();
if (!hasFlexGap()) spaceFlexItems(document.body);
// Imported only now: modules imported at the top would run before the line above, and some of the
// app's need what it adds as soon as they load.
void import("./start");
