-- What has been played across every room, one row per kind of content, so a new room does not
-- start over with prompts the same friends saw last time. `item_ids` holds one id a line.

CREATE TABLE played_content (
  kind TEXT PRIMARY KEY,
  item_ids TEXT NOT NULL
);
