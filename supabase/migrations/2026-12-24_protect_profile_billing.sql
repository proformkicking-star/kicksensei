-- Stop signed-in users from giving themselves a paid plan or more analyses.
--
-- Run this ONLY AFTER the code that counts analyses on the server (/api/analyze) is live.
--
-- What it does: when a normal signed-in user (or anyone using the public anon key) inserts or
-- updates their own profile, these columns are kept as they were (update) or set to the free
-- defaults (insert): plan, analyses_used, analyses_limit, plan_reset_date,
-- stripe_customer_id, stripe_subscription_id. Every other column (name, age, colour,
-- goals, ...) saves as normal. Nothing errors: the protected values are simply ignored.
--
-- Not affected: the server (service key: Stripe webhook, /api/analyze, cron), the signup
-- trigger that creates new profiles, and the Supabase SQL editor.
--
-- ADD-ONLY: creates one new function and one new trigger. No table, column or data changes.

create or replace function public.protect_profile_billing_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '');
begin
  -- Only requests from the app's browser (signed in or anonymous) are limited.
  if jwt_role not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.analyses_used := 0;
    new.analyses_limit := 5;   -- the free plan (pricing page: 5 analyses a month)
    new.plan_reset_date := null;
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
  else
    new.plan := old.plan;
    new.analyses_used := old.analyses_used;
    new.analyses_limit := old.analyses_limit;
    new.plan_reset_date := old.plan_reset_date;
    new.stripe_customer_id := old.stripe_customer_id;
    new.stripe_subscription_id := old.stripe_subscription_id;
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'protect_profile_billing_columns'
      and tgrelid = 'public.profiles'::regclass
  ) then
    create trigger protect_profile_billing_columns
      before insert or update on public.profiles
      for each row execute function public.protect_profile_billing_columns();
  end if;
end;
$$;
