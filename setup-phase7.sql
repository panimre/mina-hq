-- Mina HQ · Photos (vision board, dashboard banner, page header photos)
-- Run once in Supabase → SQL Editor. Safe to run again.

-- Private photo storage: bucket "hq-images", 10 MB per photo, not public.
insert into storage.buckets (id, name, public, file_size_limit)
values ('hq-images', 'hq-images', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

-- Only you (signed in) can see, add, change or delete your photos.
drop policy if exists "hq images read"   on storage.objects;
drop policy if exists "hq images insert" on storage.objects;
drop policy if exists "hq images update" on storage.objects;
drop policy if exists "hq images delete" on storage.objects;

create policy "hq images read" on storage.objects for select to authenticated
  using (bucket_id = 'hq-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "hq images insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'hq-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "hq images update" on storage.objects for update to authenticated
  using (bucket_id = 'hq-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "hq images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'hq-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Check: this should show one row, hq-images, public = false.
select id, public from storage.buckets where id = 'hq-images';
