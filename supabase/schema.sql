-- Slovo Serbian Learning PWA — Supabase Postgres Schema
-- Run this entire script once in Supabase Dashboard -> SQL Editor.

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  xp integer not null default 0,
  streak_days integer not null default 0,
  last_practice_date date,
  script_mode text not null default 'dual' check (script_mode in ('cyrillic', 'latin', 'dual')),
  last_unit_id text,
  last_item_index integer not null default 0,
  completed_units jsonb not null default '{}'::jsonb,
  completed_items jsonb not null default '{}'::jsonb,
  weak_items jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Keep updated_at fresh on every update
create or replace function public.set_user_progress_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_progress_updated_at on public.user_progress;
create trigger trg_user_progress_updated_at
before update on public.user_progress
for each row
execute function public.set_user_progress_updated_at();

-- Strict Row-Level Security: each learner can only read/write their own progress
alter table public.user_progress enable row level security;

drop policy if exists "Users can read own progress" on public.user_progress;
create policy "Users can read own progress"
  on public.user_progress
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own progress" on public.user_progress;
create policy "Users can insert own progress"
  on public.user_progress
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own progress" on public.user_progress;
create policy "Users can update own progress"
  on public.user_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Optional index for analytics/leaderboards later
create index if not exists idx_user_progress_updated_at
  on public.user_progress (updated_at desc);
