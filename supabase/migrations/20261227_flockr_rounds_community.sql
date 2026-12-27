/* Flockr: opens on the 1st, closes on the 28th, every month. Plus the community, voice notes, and "seen by your coach". */
alter table public.flockr_groups add column if not exists monthly boolean not null default false, add column if not exists host_note text, add column if not exists host_note_at timestamptz;
alter table public.flockr_members add column if not exists round date, add column if not exists cue text, add column if not exists next jsonb, add column if not exists community_seen_at timestamptz;
alter table public.flockr_days add column if not exists voice_path text, add column if not exists voice_s int, add column if not exists hidden boolean not null default false, add column if not exists removed boolean not null default false, add column if not exists seen_at timestamptz, add column if not exists why text;
alter table public.flockr_cheers add column if not exists kind text not null default 'well' check (kind in ('well','respect','same'));
create table if not exists public.flockr_rounds (
  member_id uuid not null references public.flockr_members(id) on delete cascade, starts_on date not null, goal text, proof text, did int not null default 0, partly int not null default 0,
  created_at timestamptz not null default now(), primary key (member_id, starts_on));
create table if not exists public.flockr_replies (
  id uuid primary key default gen_random_uuid(), day_id uuid not null references public.flockr_days(id) on delete cascade, member_id uuid not null references public.flockr_members(id) on delete cascade,
  body text not null check (length(body) between 1 and 300), created_at timestamptz not null default now(), removed_at timestamptz);
create index if not exists flockr_replies_day on public.flockr_replies(day_id, created_at);
create table if not exists public.flockr_reports (
  id uuid primary key default gen_random_uuid(), day_id uuid references public.flockr_days(id) on delete cascade, reply_id uuid references public.flockr_replies(id) on delete cascade,
  member_id uuid not null references public.flockr_members(id) on delete cascade, created_at timestamptz not null default now(), done_at timestamptz);
do $$ declare t text; begin foreach t in array array['flockr_rounds','flockr_replies','flockr_reports'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop; end $$;
update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm','audio/mp4','audio/webm','audio/mpeg','audio/ogg','audio/aac'] where id = 'flockr';
update public.flockr_groups set starts_on = '2027-01-01', days = 28, monthly = true, buddies_from = '2027-01-08' where code = 'FWG07';
update public.flockr_groups set days = 28 where code = 'PRACTICE';
