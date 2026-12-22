-- Voting review for each video analysis: which checks the 3 runs disagreed on ("borderline").
-- For Coach Mike's review only. RLS is on with no policies, so kickers can't read it;
-- the server writes it with the service key. A kick links to its review through
-- kicks.analysis->>'reviewId'.
create table if not exists analysis_reviews (
  id uuid primary key,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  kick_type text,
  distance numeric,
  views text[],
  runs smallint,
  borderline jsonb not null default '[]'::jsonb
);
alter table analysis_reviews enable row level security;
