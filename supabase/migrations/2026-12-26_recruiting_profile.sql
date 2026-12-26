-- Recruiting Profile upgrade (approved 2026-12-26).
-- ADD-ONLY: new columns and one index. Nothing existing is changed or deleted, and the
-- reels table and its data are left exactly as they are.

-- Recruiting videos: null = not on the profile; 1 = main video, then 2 and 3.
alter table kicks add column if not exists recruiting_order smallint;
-- Stops two kicks from having the same spot for one athlete.
create unique index if not exists kicks_recruiting_order_unique
  on kicks (user_id, recruiting_order) where recruiting_order is not null;

-- Recruiter basics (all optional).
alter table profiles add column if not exists grad_year smallint;
alter table profiles add column if not exists school text;
alter table profiles add column if not exists height_in smallint;
alter table profiles add column if not exists weight_lb smallint;
alter table profiles add column if not exists contact_email text;
alter table profiles add column if not exists contact_phone text;
alter table profiles add column if not exists hudl_url text;
alter table profiles add column if not exists x_handle text;
-- Which of these the athlete chose to show; everything starts hidden.
alter table profiles add column if not exists recruiting_show jsonb default '{}'::jsonb;
