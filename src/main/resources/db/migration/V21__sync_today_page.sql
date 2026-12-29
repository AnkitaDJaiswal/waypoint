-- iPhone sync now covers the Today page too (docs/iphone-app.md).

-- In plain words: every database starts with four life areas (ids 1 to 4). If the owner deleted one of them before
-- syncing knew about life areas, nobody wrote that down, and the iPhone's untouched copy would bring it back. So this
-- writes the deletion down now, with an early time: any real change made later still wins over it.
INSERT INTO sync_stamp (tbl, key, at)
SELECT 'life_area', json_array(n.id), '2026-01-01T00:00:00.000Z'
FROM (SELECT 1 AS id UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) n
WHERE NOT EXISTS (SELECT 1 FROM life_area a WHERE a.id = n.id);
