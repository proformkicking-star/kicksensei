-- Favorites (2026-12-24). Additive only.
-- Owner-only changes are already enforced by the existing policy
-- "Users can update own kicks" (for update using (auth.uid() = user_id)).
alter table kicks add column if not exists is_favorite boolean not null default false;
