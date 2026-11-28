-- Mina HQ · Phase 4: EndoChat Studio
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.

-- 1) Studio data: one row per item (episode, script, guest, post, setting…), private to your login.
create table if not exists public.hq_endochat (
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  coll       text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, coll, id)
);

alter table public.hq_endochat enable row level security;

drop policy if exists "endochat owner read"   on public.hq_endochat;
drop policy if exists "endochat owner insert" on public.hq_endochat;
drop policy if exists "endochat owner update" on public.hq_endochat;
drop policy if exists "endochat owner delete" on public.hq_endochat;

create policy "endochat owner read"   on public.hq_endochat for select to authenticated using (user_id = auth.uid());
create policy "endochat owner insert" on public.hq_endochat for insert to authenticated with check (user_id = auth.uid());
create policy "endochat owner update" on public.hq_endochat for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "endochat owner delete" on public.hq_endochat for delete to authenticated using (user_id = auth.uid());

revoke all on public.hq_endochat from anon;
grant select, insert, update, delete on public.hq_endochat to authenticated;

-- 2) Private file storage: bucket "endochat", 20 MB per file, not public.
insert into storage.buckets (id, name, public, file_size_limit)
values ('endochat', 'endochat', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

-- Each file lives in a folder named after your user ID; only you can touch it.
drop policy if exists "endochat files read"   on storage.objects;
drop policy if exists "endochat files insert" on storage.objects;
drop policy if exists "endochat files update" on storage.objects;
drop policy if exists "endochat files delete" on storage.objects;

create policy "endochat files read" on storage.objects for select to authenticated
  using (bucket_id = 'endochat' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "endochat files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'endochat' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "endochat files update" on storage.objects for update to authenticated
  using (bucket_id = 'endochat' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "endochat files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'endochat' and (storage.foldername(name))[1] = auth.uid()::text);
