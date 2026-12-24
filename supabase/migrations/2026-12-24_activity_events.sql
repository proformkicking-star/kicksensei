-- Activity tracking for the Drive attribute (2026-12-24). Already run in the Supabase SQL Editor.
-- One row each time a kicker opens a kick's results. Additive only.
create table if not exists activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('result_view')),
  kick_id uuid references kicks(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists activity_events_user_time on activity_events (user_id, created_at desc);
alter table activity_events enable row level security;
create policy "Users add own activity" on activity_events for insert with check (auth.uid() = user_id);
create policy "Users read own activity" on activity_events for select using (auth.uid() = user_id);
