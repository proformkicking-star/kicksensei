-- Run this in your Supabase SQL editor (Dashboard -> SQL Editor -> New Query)

create table if not exists kicks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  kick_type text not null,
  distance integer not null,
  score integer not null,
  analysis jsonb,
  created_at timestamp with time zone default now()
);

-- Enable Row Level Security
alter table kicks enable row level security;

-- Users can only see their own kicks
create policy "Users can view own kicks" on kicks
  for select using (auth.uid() = user_id);

-- Users can insert their own kicks
create policy "Users can insert own kicks" on kicks
  for insert with check (auth.uid() = user_id);

-- Users can delete their own kicks
create policy "Users can delete own kicks" on kicks
  for delete using (auth.uid() = user_id);

-- Users can update their own kicks (e.g. leaderboard_public toggle)
create policy "Users can update own kicks" on kicks
  for update using (auth.uid() = user_id);

-- Leaderboard privacy flag (default public)
alter table kicks add column if not exists leaderboard_public boolean default true;

-- ============================================================
-- Profiles table migration: add subscription/plan columns
-- Run this in Supabase SQL Editor if the profiles table exists
-- ============================================================
alter table profiles add column if not exists plan text default 'free';
alter table profiles add column if not exists analyses_used integer default 0;
alter table profiles add column if not exists analyses_limit integer default 2;
alter table profiles add column if not exists plan_reset_date timestamptz;
alter table profiles add column if not exists stripe_customer_id text;
alter table profiles add column if not exists stripe_subscription_id text;

-- Update free tier to 15 analyses/month
alter table profiles alter column analyses_limit set default 15;

-- ============================================================
-- v2 rebuild: new columns for onboarding, video, training plans
-- ============================================================
alter table profiles add column if not exists onboarding_complete boolean default false;
alter table profiles add column if not exists state text;
alter table profiles add column if not exists country text default 'United States';

alter table kicks add column if not exists video_url text;
alter table kicks add column if not exists training_plan jsonb;
alter table kicks add column if not exists stretch_routine jsonb;
alter table kicks add column if not exists hang_time numeric;

-- ============================================================
-- Coach feature: coach_athletes and kick_notes tables
-- ============================================================

create table if not exists coach_athletes (
  id uuid default gen_random_uuid() primary key,
  coach_id uuid references auth.users(id) on delete cascade not null,
  athlete_email text not null,
  athlete_id uuid references auth.users(id) on delete set null,
  invited_at timestamptz default now(),
  unique(coach_id, athlete_email)
);

alter table coach_athletes enable row level security;

create policy "Coaches manage own athlete list" on coach_athletes
  for all using (auth.uid() = coach_id);

create table if not exists kick_notes (
  id uuid default gen_random_uuid() primary key,
  kick_id uuid references kicks(id) on delete cascade not null,
  coach_id uuid references auth.users(id) on delete cascade not null,
  note text not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(kick_id, coach_id)
);

alter table kick_notes enable row level security;

create policy "Coaches manage own notes" on kick_notes
  for all using (auth.uid() = coach_id);

create policy "Athletes view notes on own kicks" on kick_notes
  for select using (
    exists (select 1 from kicks where kicks.id = kick_notes.kick_id and kicks.user_id = auth.uid())
  );

-- ============================================================
-- Customization: featured badge, banner, title
-- ============================================================
alter table profiles add column if not exists featured_badge_id text;
alter table profiles add column if not exists featured_banner text default 'default';
alter table profiles add column if not exists featured_title text;

-- ============================================================
-- Trigger: auto-create profile row with 2 free analyses on signup
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, plan, analyses_used, analyses_limit)
  values (new.id, 'free', 0, 15)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- v2 Rebuild additions (2026-06-16)
-- ============================================================

-- Training goal columns on profiles
alter table profiles add column if not exists goal_improve text;
alter table profiles add column if not exists goal_blocker text;
alter table profiles add column if not exists goal_outcome text;
alter table profiles add column if not exists app_version_seen text;

-- Season column on kicks (season=1 = old kicks, season=2 = current season)
alter table kicks add column if not exists season integer default 2;

-- Backfill: anything logged before the v2 launch (2026-06-16) is season 1
update kicks set season = 1 where created_at < '2026-06-16 00:00:00+00';
-- Everything from launch day onwards stays at season 2 (the column default)
update kicks set season = 2 where season is null;

-- Chat messages table for AI Coach persistent history
create table if not exists chat_messages (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  "role" text not null check ("role" in ('user', 'assistant')),
  content text not null,
  created_at timestamptz default now()
);

alter table chat_messages enable row level security;

create policy "Users manage own messages" on chat_messages
  for all using (auth.uid() = user_id);

-- ============================================================
-- Recruiting profile (All-American / Coach plan feature)
-- ============================================================
alter table profiles add column if not exists recruiting_assessment text;
alter table profiles add column if not exists recruiting_roadmap text;
alter table profiles add column if not exists recruiting_generated_at timestamptz;

-- ============================================================
-- Notifications table (coach notes → athlete alerts)
-- ============================================================
create table if not exists notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null,
  title text not null,
  body text,
  kick_id uuid references kicks(id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz default now(),
  unique(user_id, kick_id, type)
);

alter table notifications enable row level security;

create policy "Users read own notifications" on notifications
  for select using (auth.uid() = user_id);

create policy "Users update own notifications" on notifications
  for update using (auth.uid() = user_id);

-- Service role insert/upsert is handled via service key (bypasses RLS)

-- ============================================================
-- RLS policies for profiles table
-- Without these, client-side reads return { data: null, error: null }
-- which silently downgrades paid users to 'free' plan in the UI
-- Run this in Supabase SQL Editor if not already applied
-- ============================================================
alter table profiles enable row level security;

create policy "Users can view own profile" on profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on profiles
  for update using (auth.uid() = id);

create policy "Users can insert own profile" on profiles
  for insert with check (auth.uid() = id);

-- ============================================================
-- Update trigger to use 5 free analyses (new pricing)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, plan, analyses_used, analyses_limit)
  values (new.id, 'free', 0, 5)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

-- ============================================================
-- kick_frame_analyses: per-phase frame captures from the gallery
-- ============================================================
create table if not exists kick_frame_analyses (
  id uuid default gen_random_uuid() primary key,
  kick_id uuid references kicks(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  phase_name text not null,
  timestamp_sec numeric,
  thumbnail_data_url text,
  what_looks_correct text,
  what_needs_work text,
  actionable_fix text,
  created_at timestamptz default now()
);

alter table kick_frame_analyses enable row level security;

create policy "Users manage own frame analyses" on kick_frame_analyses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- Progress page: kick-specific goals
-- ============================================================
alter table profiles add column if not exists goal_fg integer;
alter table profiles add column if not exists goal_ko integer;
alter table profiles add column if not exists goal_punt integer;
alter table profiles add column if not exists goal_punt_hang numeric;
alter table profiles add column if not exists goal_ko_hang numeric;
alter table profiles add column if not exists goal_ovr integer;
-- legacy (keep for backward compat, new code uses goal_fg / goal_ko / goal_punt)
alter table profiles add column if not exists goal_distance integer;

-- ============================================================
-- Conversations table for chat sidebar (Part 4)
-- ============================================================
create table if not exists conversations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  chat_type text not null check (chat_type in ('coach', 'recruiting')),
  title text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table conversations enable row level security;
drop policy if exists "Users manage own conversations" on conversations;
create policy "Users manage own conversations" on conversations
  for all using (auth.uid() = user_id);

alter table chat_messages add column if not exists conversation_id uuid references conversations(id) on delete cascade;
alter table chat_messages add column if not exists chat_type text default 'coach';

-- ============================================================
-- Weekly highlight reels
-- ============================================================
create table if not exists reels (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  week_start date not null,
  kick_ids jsonb not null default '[]',
  finalized boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, week_start)
);
alter table reels enable row level security;
create policy "Users manage own reels" on reels
  for all using (auth.uid() = user_id);
-- Public read for shareable links
create policy "Public read finalized reels" on reels
  for select using (finalized = true);

-- ============================================================
-- Storage: kick-videos bucket policies
-- Run in Supabase SQL Editor after creating the kick-videos bucket (public)
-- ============================================================
create policy "Authenticated users can upload kick videos"
on storage.objects for insert
with check (bucket_id = 'kick-videos' and auth.role() = 'authenticated');

create policy "Public can view kick videos"
on storage.objects for select
using (bucket_id = 'kick-videos');

-- ============================================================
-- result column: track made/missed per kick
-- ============================================================
alter table kicks add column if not exists result text check (result in ('made', 'missed'));

-- ============================================================
-- Trial support: granular subscription state + trial end date
-- subscription_status: trialing | active | past_due | canceled
-- trial_ends_at: populated when status = 'trialing', used for
--   "trial ends in N days" banners and day-5/6 cron reminders
-- ============================================================
alter table profiles add column if not exists subscription_status text;
alter table profiles add column if not exists trial_ends_at timestamptz;

-- ============================================================
-- 10 Pro Form attributes (2026-12-14)
-- See supabase/migrations/2026-12-14_ten_attributes.sql
-- ============================================================
alter table kicks add column if not exists analysis_version smallint default 1;
alter table kicks add column if not exists attribute_scores jsonb;
alter table kicks add column if not exists top_fix_attribute text;
alter table kicks add column if not exists camera_angles text[];
alter table kicks alter column score drop not null;

-- 2026-12-21: 9 technique checks (analysis_version 3)
alter table kicks add column if not exists tee_height_in numeric;
alter table profiles add column if not exists leg_length_in numeric;
alter table profiles add column if not exists kicking_foot text;
