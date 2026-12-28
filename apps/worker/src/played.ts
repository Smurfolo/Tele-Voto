// What has been played across every room. One group of friends plays here, so there is one memory:
// a prompt comes back only once the enabled packs have run out of new ones, whatever room it was in.
import type { ContentKind } from "@opg/sdk";

/** Where the ids live. The Worker backs it with D1, tests with memory. */
export interface PlayedStore {
  read(kind: ContentKind): Promise<string | null>;
  write(kind: ContentKind, itemIds: string): Promise<void>;
}

/** The memory a room deals by. */
export interface PlayedLog {
  /** Undefined when it could not be read: the room then goes by its own memory. */
  recall(kind: ContentKind): Promise<string[] | undefined>;
  remember(kind: ContentKind, itemIds: readonly string[]): Promise<void>;
}

export const READ_PLAYED_SQL = "SELECT item_ids FROM played_content WHERE kind = ?";
export const WRITE_PLAYED_SQL = `INSERT INTO played_content (kind, item_ids) VALUES (?, ?)
   ON CONFLICT(kind) DO UPDATE SET item_ids = excluded.item_ids`;

/** No id holds a line break: they are slugs, or a word pair. */
const BETWEEN_IDS = "\n";

export function createPlayedLog(store: PlayedStore): PlayedLog {
  return {
    async recall(kind) {
      try {
        const row = (await store.read(kind)) ?? "";
        return row === "" ? [] : row.split(BETWEEN_IDS);
      } catch (error) {
        // A repeated prompt is better than a game that does not start.
        console.error("the played content could not be read", error);
        return undefined;
      }
    },
    remember: (kind, itemIds) => store.write(kind, itemIds.join(BETWEEN_IDS)),
  };
}

export function createD1PlayedStore(db: D1Database): PlayedStore {
  return {
    async read(kind) {
      return db.prepare(READ_PLAYED_SQL).bind(kind).first<string>("item_ids");
    },
    async write(kind, itemIds) {
      await db.prepare(WRITE_PLAYED_SQL).bind(kind, itemIds).run();
    },
  };
}
