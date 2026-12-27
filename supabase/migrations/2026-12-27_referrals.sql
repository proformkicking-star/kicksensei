-- "Invite a teammate" referral program.
--
-- ADD-ONLY: creates 3 new tables, 2 new functions and 2 new triggers. No existing table, column
-- or row is changed or removed. The triggers only READ kicks and profiles and write to the new
-- referrals table. Prices, plans and payment code are untouched.
--
-- Who can do what (row-level security):
--   referral_codes   athletes can read their own code. Only the server creates codes.
--   referrals        nobody can read or write from the app; only the server (service key).
--                    Athletes only ever see counts, never who their friends are.
--   referral_rewards athletes can read their own rewards. Only the server adds or changes them.

-- 1. Each athlete's personal invite code.
create table if not exists public.referral_codes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique,
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
drop policy if exists "referral_codes: read own" on public.referral_codes;
create policy "referral_codes: read own" on public.referral_codes
  for select to authenticated using (auth.uid() = user_id);

-- 2. Who invited whom. A friend can be linked to one referrer only, never to themselves.
create table if not exists public.referrals (
  id                uuid primary key default gen_random_uuid(),
  referrer_id       uuid not null references auth.users(id) on delete cascade,
  referred_id       uuid not null unique references auth.users(id) on delete cascade,
  code              text not null,
  created_at        timestamptz not null default now(),
  first_analysis_at timestamptz,   -- the friend's first analyzed kick was saved
  paid_since        timestamptz,   -- the friend's Pro subscription became active (cleared if it stops)
  qualified_paid_at timestamptz,   -- the friend stayed a paying member for 30 days (counts for good)
  constraint referrals_not_self check (referrer_id <> referred_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id);
alter table public.referrals enable row level security;   -- no policies: server only

-- 3. Rewards, each given once per athlete (the unique rule).
create table if not exists public.referral_rewards (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  reward             text not null check (reward in ('captain_frame', 'mike_session')),
  status             text not null default 'earned' check (status in ('earned', 'booked', 'completed')),
  earned_at          timestamptz not null default now(),
  book_by            timestamptz,  -- sessions: book within 6 months of earning
  booked_at          timestamptz,
  completed_at       timestamptz,
  guardian_confirmed boolean not null default false,
  constraint referral_rewards_once unique (user_id, reward)
);
alter table public.referral_rewards enable row level security;
drop policy if exists "referral_rewards: read own" on public.referral_rewards;
create policy "referral_rewards: read own" on public.referral_rewards
  for select to authenticated using (auth.uid() = user_id);

-- 4. When a referred friend saves their first analyzed kick, note the time.
create or replace function public.referral_note_first_analysis()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.analysis is not null then
    update public.referrals set first_analysis_at = now()
     where referred_id = new.user_id and first_analysis_at is null;
  end if;
  return new;
end;
$$;
drop trigger if exists referral_note_first_analysis on public.kicks;
create trigger referral_note_first_analysis
  after insert on public.kicks
  for each row execute function public.referral_note_first_analysis();

-- 5. When a referred friend's plan or subscription status changes:
--    becomes Pro with an active (paid, not trial) subscription -> paid_since is set;
--    stops paying -> it counts if they had paid for 30 days, otherwise paid_since is cleared.
create or replace function public.referral_note_payment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.plan = 'pro' and new.subscription_status = 'active' then
    update public.referrals set paid_since = now()
     where referred_id = new.id and paid_since is null and qualified_paid_at is null;
  else
    update public.referrals
       set qualified_paid_at = case when paid_since <= now() - interval '30 days' then paid_since + interval '30 days' end,
           paid_since = null
     where referred_id = new.id and paid_since is not null and qualified_paid_at is null;
  end if;
  return new;
end;
$$;
drop trigger if exists referral_note_payment on public.profiles;
create trigger referral_note_payment
  after update of plan, subscription_status on public.profiles
  for each row
  when (old.plan is distinct from new.plan or old.subscription_status is distinct from new.subscription_status)
  execute function public.referral_note_payment();
