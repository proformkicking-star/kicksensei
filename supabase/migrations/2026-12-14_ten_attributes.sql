-- ============================================================
-- 10 Pro Form attributes (2026-12-14)
-- Run in Supabase SQL Editor BEFORE deploying the app code that uses it.
-- Additive only: no columns are dropped or renamed, and existing rows keep
-- their data. The full analysis stays in kicks.analysis (jsonb).
-- ============================================================

-- 1 = legacy 5-section analysis, 2 = 10 Pro Form attributes.
-- Existing rows get 1 from the default; the app writes 2 for new kicks.
alter table kicks add column if not exists analysis_version smallint default 1;

-- Per-attribute scores for querying and charts, e.g.
-- {"lineup": 82, "stance": null, "steps": 74, ...}  (null = not visible from the angle)
alter table kicks add column if not exists attribute_scores jsonb;

-- Key of the Top Fix attribute (earliest faulty one), e.g. 'plantFoot'.
alter table kicks add column if not exists top_fix_attribute text;

-- Camera angles the kicker picked under "Filmed from" on upload, e.g. {behind,side}.
-- Null for older kicks and for kicks without video.
alter table kicks add column if not exists camera_angles text[];

-- Text-only analyses (no video) can no longer be scored, so these kicks are
-- saved with score = null and left out of OVR. This removes the NOT NULL
-- constraint only; no existing value changes.
alter table kicks alter column score drop not null;
