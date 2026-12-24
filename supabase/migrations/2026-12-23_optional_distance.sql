-- Distance becomes an optional detail the kicker may enter (2026-12-23).
-- Scores come only from the AI form evaluation, so a kick must save with no distance.
-- Run in the Supabase SQL Editor BEFORE deploying the app code that uses it.
-- This only allows blanks from now on: no data is changed or deleted.
-- (kicks.result and kicks.hang_time already allow blanks.)
alter table kicks alter column distance drop not null;
