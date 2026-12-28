// A smart TV keeps the browser it was sold with: a 2020 Samsung runs Chromium 69, a 2021 one
// 76, a 2022 one 85. The build lowers newer syntax for them (`build.target` in vite.config.ts); this file
// adds the few functions they lack. It runs before the app's own modules: see main.tsx.

type Extendable = Window | typeof Array.prototype | typeof String.prototype | ObjectConstructor | PromiseConstructor | typeof Intl | CSSStyleDeclaration;

function addMissing(target: Extendable, name: string, property: PropertyDescriptor): void {
  if (name in target) return;
  Object.defineProperty(target, name, { configurable: true, ...property });
}

/** What `list.at(index)` gives. */
export function itemAt<T>(list: ArrayLike<T>, index: number): T | undefined {
  const whole = Math.trunc(index) || 0;
  return list[whole < 0 ? list.length + whole : whole];
}

const AT_METHOD: PropertyDescriptor = {
  value(this: ArrayLike<string>, index: number) {
    return itemAt(this, index);
  },
  writable: true,
};

const HAS_OWN: PropertyDescriptor = {
  value: (target: Record<string, string>, key: string) => Object.prototype.hasOwnProperty.call(target, key),
  writable: true,
};

/** What `Object.fromEntries(entries)` gives. */
export function fromEntries<T>(entries: Iterable<readonly [string, T]>) {
  return Object.assign({}, ...Array.from(entries, ([key, value]) => ({ [key]: value })));
}

/** What `Promise.allSettled(promises)` gives. */
export function allSettled<T>(promises: Iterable<T | PromiseLike<T>>): Promise<PromiseSettledResult<T>[]> {
  const settled = Array.from(promises, async (promise): Promise<PromiseSettledResult<T>> => {
    try {
      return { status: "fulfilled", value: await promise };
    } catch (reason) {
      return { status: "rejected", reason };
    }
  });
  return Promise.all(settled);
}

/** `text.replaceAll(from, to)` for a plain `from`, the only kind the app uses. */
const REPLACE_ALL: PropertyDescriptor = {
  value(this: string, from: string, to: string) {
    return this.split(from).join(to);
  },
  writable: true,
};

/** A character with the accents, skin tones and joined emoji that follow it. */
const VISIBLE_CHARACTER = /.(?:\p{M}|\p{Emoji_Modifier}|\u200D.)*/gsu;

/** As much of `Intl.Segmenter` as the app uses: the characters a reader sees, one by one. */
export class CharacterSegmenter {
  segment(text: string): { segment: string }[] {
    return (text.match(VISIBLE_CHARACTER) ?? []).map((segment) => ({ segment }));
  }
}

/** The `inset` style as the four sides it stands for. Every inline use here has a single value. */
export const FOUR_SIDES: PropertyDescriptor = {
  set(this: CSSStyleDeclaration, value: string) {
    this.top = value;
    this.right = value;
    this.bottom = value;
    this.left = value;
  },
};

export function supportOlderBrowsers(): void {
  addMissing(window, "globalThis", { value: window, writable: true });
  addMissing(window, "queueMicrotask", { value: (task: () => void) => void Promise.resolve().then(task), writable: true });
  addMissing(Object, "fromEntries", { value: fromEntries, writable: true });
  addMissing(Promise, "allSettled", { value: allSettled, writable: true });
  addMissing(String.prototype, "replaceAll", REPLACE_ALL);
  addMissing(Array.prototype, "at", AT_METHOD);
  addMissing(String.prototype, "at", AT_METHOD);
  addMissing(Object, "hasOwn", HAS_OWN);
  addMissing(Intl, "Segmenter", { value: CharacterSegmenter, writable: true });
  addMissing(CSSStyleDeclaration.prototype, "inset", FOUR_SIDES);
}
