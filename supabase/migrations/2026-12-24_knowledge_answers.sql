-- Knowledge Check answers (2026-12-24). Additive only.
-- One row per answer; users can only add and read their own.
create table if not exists knowledge_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  correct boolean not null,
  answered_at timestamptz not null default now()
);
create index if not exists knowledge_answers_user on knowledge_answers (user_id, question_id);
alter table knowledge_answers enable row level security;
create policy "Users add own answers" on knowledge_answers for insert with check (auth.uid() = user_id);
create policy "Users read own answers" on knowledge_answers for select using (auth.uid() = user_id);
