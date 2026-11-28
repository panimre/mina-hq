-- Mina HQ · Phase 5: Content Studio
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.
--
-- Your existing posts and ideas stay exactly where they are (content_posts, content_ideas).
-- This step locks them to your Mina HQ login. Until now they were readable by anyone
-- who had the public key, because the old Content Studio had no login.

-- 0) Make sure the tables and media columns exist (no-op if they already do).
create extension if not exists "uuid-ossp";
create table if not exists public.content_posts (
  id uuid primary key default uuid_generate_v4(),
  brand text not null, platforms text[] default '{}', post_type text, topic text, caption text,
  media_link text, canva_link text, status text default 'Drafted', scheduled_date timestamptz,
  buffer_id text, created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.content_ideas (
  id uuid primary key default uuid_generate_v4(),
  brand text not null, idea text, format text, platform text, status text default 'Idea',
  created_at timestamptz default now()
);
alter table public.content_posts add column if not exists media_url text;
alter table public.content_posts add column if not exists media_type text;

-- 0b) Allow every brand key (your posts can now use 'mat' for Master The Material).
alter table public.content_posts drop constraint if exists content_posts_brand_check;
alter table public.content_ideas drop constraint if exists content_ideas_brand_check;

-- 1) Owner column. New rows are stamped with your user ID automatically.
alter table public.content_posts add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.content_ideas add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.content_posts alter column user_id set default auth.uid();
alter table public.content_ideas alter column user_id set default auth.uid();

-- 2) Give your existing posts and ideas to your login.
--    Mina HQ has one user (you), so this picks that account.
update public.content_posts set user_id = (select id from auth.users order by created_at limit 1) where user_id is null;
update public.content_ideas set user_id = (select id from auth.users order by created_at limit 1) where user_id is null;

-- 3) Lock both tables to their owner.
alter table public.content_posts enable row level security;
alter table public.content_ideas enable row level security;

do $$
declare pol record;
begin
  -- remove any old open policies from the pre-login Content Studio
  for pol in select policyname, tablename from pg_policies
             where schemaname = 'public' and tablename in ('content_posts', 'content_ideas') loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

create policy "content posts owner read"   on public.content_posts for select to authenticated using (user_id = auth.uid());
create policy "content posts owner insert" on public.content_posts for insert to authenticated with check (user_id = auth.uid());
create policy "content posts owner update" on public.content_posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "content posts owner delete" on public.content_posts for delete to authenticated using (user_id = auth.uid());

create policy "content ideas owner read"   on public.content_ideas for select to authenticated using (user_id = auth.uid());
create policy "content ideas owner insert" on public.content_ideas for insert to authenticated with check (user_id = auth.uid());
create policy "content ideas owner update" on public.content_ideas for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "content ideas owner delete" on public.content_ideas for delete to authenticated using (user_id = auth.uid());

revoke all on public.content_posts from anon;
revoke all on public.content_ideas from anon;
grant select, insert, update, delete on public.content_posts to authenticated;
grant select, insert, update, delete on public.content_ideas to authenticated;

-- 4) Post media (photos/videos) bucket "content-media".
--    Viewing stays public so the links work wherever you post them,
--    but only you (signed in) can upload or delete, inside your own folder.
insert into storage.buckets (id, name, public) values ('content-media', 'content-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public media uploads" on storage.objects;
drop policy if exists "Public media delete" on storage.objects;
drop policy if exists "Public media access" on storage.objects;
drop policy if exists "content media insert" on storage.objects;
drop policy if exists "content media update" on storage.objects;
drop policy if exists "content media delete" on storage.objects;

create policy "content media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'content-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "content media update" on storage.objects for update to authenticated
  using (bucket_id = 'content-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "content media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'content-media' and (storage.foldername(name))[1] = auth.uid()::text);
-- (No select policy is needed for public viewing of a public bucket.)
