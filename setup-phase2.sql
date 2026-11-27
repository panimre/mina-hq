-- Mina HQ · Phase 2 (Money) setup
-- Run once in Supabase → SQL Editor. Safe to run again.

create table if not exists public.hq_money (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.hq_money enable row level security;

drop policy if exists "hq_money owner read"   on public.hq_money;
drop policy if exists "hq_money owner insert" on public.hq_money;
drop policy if exists "hq_money owner update" on public.hq_money;
drop policy if exists "hq_money owner delete" on public.hq_money;

create policy "hq_money owner read"   on public.hq_money for select to authenticated using (user_id = auth.uid());
create policy "hq_money owner insert" on public.hq_money for insert to authenticated with check (user_id = auth.uid());
create policy "hq_money owner update" on public.hq_money for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "hq_money owner delete" on public.hq_money for delete to authenticated using (user_id = auth.uid());

revoke all on public.hq_money from anon;
grant select, insert, update, delete on public.hq_money to authenticated;
