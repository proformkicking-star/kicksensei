-- Kick card thumbnails (2026-12-24).
-- A small JPEG from each kick's own video (the marked Contact frame, else Backswing Top),
-- stored in the kick-videos bucket next to the video. Null for kicks without one.
-- Run in the Supabase SQL Editor BEFORE deploying the app code that uses it.
-- Additive only: no existing column or data changes.
alter table kicks add column if not exists thumbnail_url text;
