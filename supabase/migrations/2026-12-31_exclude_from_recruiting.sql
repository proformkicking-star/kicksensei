-- "Exclude from recruiting" switch in My Kicks (test videos or someone else's kick).
-- ADD-ONLY: one new column. Every existing kick gets false (not excluded); nothing else changes.
alter table kicks add column if not exists exclude_from_recruiting boolean not null default false;
