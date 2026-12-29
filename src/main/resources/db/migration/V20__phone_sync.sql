-- iPhone sync (docs/specs/2026-12-iphone-home-screen-app.md). Bookkeeping only, not your data.

-- In plain words: when each synced row last changed. One line per row ever changed since syncing exists:
-- tbl = the table, key = the row's primary key as JSON (for example [12,"2027-01"]), at = the moment (UTC).
-- A line whose row is gone means "deleted at that moment". An empty "at" is the weakest: the row was made
-- automatically (a new month's copied list), so any real change on the other device wins over it.
-- Rows without a line are older than syncing and count as empty too.
CREATE TABLE sync_stamp (
    tbl TEXT NOT NULL,
    key TEXT NOT NULL,
    at  TEXT NOT NULL,
    PRIMARY KEY (tbl, key)
);

-- mode: 'on' (normal changes get the time), 'auto' (automatic changes get an empty time) or 'off'
-- (a sync file is being brought in; it carries its own times). The other lines remember the last sync.
CREATE TABLE sync_state (
    k TEXT NOT NULL PRIMARY KEY,
    v TEXT
);
INSERT INTO sync_state (k, v) VALUES ('mode', 'on');
