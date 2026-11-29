-- Mina HQ · Calendars, notifications and widgets setup
-- Run once in Supabase → SQL Editor. Safe to run again.

-- 1) Devices that get notifications (written only by the "hq" function).
create table if not exists public.hq_push_subs (
  endpoint   text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  sub        jsonb not null,
  device     text,
  created_at timestamptz not null default now(),
  last_ok    timestamptz
);
alter table public.hq_push_subs enable row level security;
revoke all on public.hq_push_subs from anon, authenticated;

-- 2) Which reminders were already sent (so nothing is sent twice).
create table if not exists public.hq_push_sent (
  user_id uuid not null references auth.users(id) on delete cascade,
  id      text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.hq_push_sent enable row level security;
revoke all on public.hq_push_sent from anon, authenticated;

-- 3) Private settings: notification keys (made automatically) and the scheduler's key.
create table if not exists public.hq_notify_config (
  id            int primary key default 1 check (id = 1),
  vapid_public  text,
  vapid_private jsonb,
  cron_key      text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
);
alter table public.hq_notify_config enable row level security;
revoke all on public.hq_notify_config from anon, authenticated;
insert into public.hq_notify_config (id) values (1) on conflict (id) do nothing;

-- 4) Scheduler: check for due reminders every minute.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'mina-hq-notify';
select cron.schedule(
  'mina-hq-notify',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://yqdupjloqxmntkhbxxox.supabase.co/functions/v1/hq',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select cron_key from public.hq_notify_config where id = 1)),
    body    := '{"action":"tick"}'::jsonb
  );
  $$
);

-- Check: this should list one job named mina-hq-notify.
select jobname, schedule, active from cron.job where jobname = 'mina-hq-notify';
