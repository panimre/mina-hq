-- Mina HQ · Phase 1 setup
-- Run once in Supabase → SQL Editor (Content Studio project). Safe to run again.

create table if not exists public.hq_docs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  key        text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.hq_docs enable row level security;

-- Only the signed-in owner can see or change their own rows. Visitors who are not signed in get nothing.
drop policy if exists "hq_docs owner read"   on public.hq_docs;
drop policy if exists "hq_docs owner insert" on public.hq_docs;
drop policy if exists "hq_docs owner update" on public.hq_docs;
drop policy if exists "hq_docs owner delete" on public.hq_docs;

create policy "hq_docs owner read"   on public.hq_docs for select to authenticated using (user_id = auth.uid());
create policy "hq_docs owner insert" on public.hq_docs for insert to authenticated with check (user_id = auth.uid());
create policy "hq_docs owner update" on public.hq_docs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "hq_docs owner delete" on public.hq_docs for delete to authenticated using (user_id = auth.uid());

revoke all on public.hq_docs from anon;
grant select, insert, update, delete on public.hq_docs to authenticated;
