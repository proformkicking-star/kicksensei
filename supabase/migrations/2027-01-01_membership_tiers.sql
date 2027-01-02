-- Membership tiers: the Free 1-video trial, and the "Notify me" list for Pro and Elite.
--
-- ADD-ONLY: creates 2 new tables with their access rules. No existing table, column or row is
-- changed or removed. Prices, plans and payment code are untouched.
--
-- Who can do what (row-level security):
--   free_video_trials    athletes can see their own row (so the app knows the trial is used).
--                        Only the server (/api/analyze, service key) adds or removes rows, so
--                        nobody can reset their own trial from the browser.
--   membership_waitlist  athletes can add themselves (their own id only) and see their own rows.
--                        Nobody can read anyone else's email.

-- 1. The Free plan's one real video analysis. One row per athlete = the trial is used.
create table if not exists public.free_video_trials (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  kick_type  text,
  used_at    timestamptz not null default now()
);
alter table public.free_video_trials enable row level security;
drop policy if exists "free_video_trials: read own" on public.free_video_trials;
create policy "free_video_trials: read own" on public.free_video_trials
  for select to authenticated using (auth.uid() = user_id);

-- 2. "Notify me" for Pro and Elite while sign-ups are coming soon. One row per athlete per tier.
create table if not exists public.membership_waitlist (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  email      text,
  tier       text not null check (tier in ('pro', 'elite')),
  created_at timestamptz not null default now(),
  constraint membership_waitlist_once unique (user_id, tier)
);
alter table public.membership_waitlist enable row level security;
drop policy if exists "membership_waitlist: add own" on public.membership_waitlist;
create policy "membership_waitlist: add own" on public.membership_waitlist
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "membership_waitlist: read own" on public.membership_waitlist;
create policy "membership_waitlist: read own" on public.membership_waitlist
  for select to authenticated using (auth.uid() = user_id);
