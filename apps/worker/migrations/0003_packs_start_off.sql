-- Packs that a new room starts with turned off, until the VIP turns them on (`startsOff` in the pack file).
-- The default keeps the Worker still live when this runs, and its seed, working.

ALTER TABLE packs ADD COLUMN starts_off INTEGER NOT NULL DEFAULT 0;
