-- Forward 07: online stream on the live page + Flockr 30-day challenge.
-- Everything here is new; the church presentation (/card, slug rlc) and Session 06's squad are untouched.

/* ---------- live page: who may watch, and what they watch ---------- */
create table if not exists public.live_streams (
  slug text primary key references public.goalcard_events(slug) on delete cascade,
  event text not null, video_id text, video_on boolean not null default false,
  meet_link text, meet_on boolean not null default false,
  delay_s int not null default 5 check (delay_s between 0 and 60),
  save_goals boolean not null default false, updated_at timestamptz not null default now());
create table if not exists public.live_access (
  slug text not null, device text not null, reg_id uuid not null references public.event_registrations(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (slug, device));
create index if not exists live_access_reg on public.live_access(slug, reg_id, created_at desc);
create table if not exists public.live_fails (id bigint generated always as identity primary key, ip text not null, created_at timestamptz not null default now());
create index if not exists live_fails_ip on public.live_fails(ip, created_at);

/* ---------- Flockr ---------- */
create table if not exists public.flockr_groups (
  id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, event text unique,
  starts_on date not null, days int not null default 30 check (days between 7 and 366), is_open boolean not null default true,
  reminders_on boolean not null default false, reminder_hour int not null default 19 check (reminder_hour between 0 and 23),
  buddies_on boolean not null default true, buddies_from date, coach_sees_phone boolean not null default false,
  goal_edit_days int not null default 3, created_at timestamptz not null default now());
create table if not exists public.flockr_coaches (
  id uuid primary key default gen_random_uuid(), group_id uuid not null references public.flockr_groups(id) on delete cascade,
  name text not null, token uuid not null unique default gen_random_uuid(), created_at timestamptz not null default now());
create table if not exists public.flockr_members (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  group_id uuid not null references public.flockr_groups(id) on delete cascade,
  reg_id uuid references public.event_registrations(id) on delete set null,
  name text not null, email text not null, phone text, token uuid not null unique default gen_random_uuid(), left_at timestamptz,
  goal text, proof text, daily text, why text, big_goal text, big_when text, goal_public boolean not null default false,
  goal_edited_at timestamptz, goal_reopened boolean not null default false,
  photo_path text, video_path text, video_public boolean not null default false,
  person_name text, person_token uuid not null unique default gen_random_uuid(), person_shared_at timestamptz, person_seen_at timestamptz,
  coach_id uuid references public.flockr_coaches(id) on delete set null, wants_genie_at timestamptz,
  buddy_ok boolean not null default false, email_on boolean not null default true,
  opened_at timestamptz, link_sent_at timestamptz, reminded_on date, unique (group_id, email));
create table if not exists public.flockr_days (
  id uuid not null unique default gen_random_uuid(), member_id uuid not null references public.flockr_members(id) on delete cascade, day date not null,
  status text not null check (status in ('did','partly','missed')), note text, photo_path text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), primary key (member_id, day));
create table if not exists public.flockr_cheers (
  day_id uuid not null references public.flockr_days(id) on delete cascade, member_id uuid not null references public.flockr_members(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (day_id, member_id));
create table if not exists public.flockr_buddies (
  id uuid primary key default gen_random_uuid(), group_id uuid not null references public.flockr_groups(id) on delete cascade,
  asker uuid not null references public.flockr_members(id) on delete cascade, asked uuid not null references public.flockr_members(id) on delete cascade,
  status text not null default 'asked' check (status in ('asked','yes','no','ended')), created_at timestamptz not null default now(), answered_at timestamptz,
  check (asker <> asked));
create index if not exists flockr_buddies_pair on public.flockr_buddies(group_id, status);
create table if not exists public.flockr_nudges (
  id bigint generated always as identity primary key, from_id uuid not null, to_id uuid not null references public.flockr_members(id) on delete cascade,
  kind text not null, created_at timestamptz not null default now());
create index if not exists flockr_nudges_to on public.flockr_nudges(to_id, created_at desc);
create table if not exists public.flockr_push (
  endpoint text primary key, member_id uuid not null references public.flockr_members(id) on delete cascade,
  p256dh text not null, auth text not null, fails int not null default 0, created_at timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['live_streams','live_access','live_fails','flockr_groups','flockr_coaches','flockr_members','flockr_days','flockr_cheers','flockr_buddies','flockr_nudges','flockr_push'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

/* every paid attendee gets a profile, including people who pay late. Never allowed to break a payment. */
create or replace function public.flockr_from_registration() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare g uuid;
begin
  begin
    select id into g from flockr_groups where event = new.event;
    if g is not null and coalesce(new.email,'') <> '' then
      if new.status = 'confirmed' and new.released_at is null then
        insert into flockr_members(group_id, reg_id, name, email, phone, big_goal)
        values (g, new.id, trim(regexp_replace(coalesce(nullif(trim(new.name),''),'Friend'), '\s+', ' ', 'g')), lower(trim(new.email)), new.phone, nullif(trim(coalesce(new.goal,'')),''))
        on conflict (group_id, email) do update set left_at = null, reg_id = coalesce(flockr_members.reg_id, excluded.reg_id);
      elsif new.released_at is not null then
        update flockr_members set left_at = now() where group_id = g and reg_id = new.id and left_at is null;
      end if;
    end if;
  exception when others then raise warning 'flockr_from_registration: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.flockr_from_registration() from public, anon, authenticated;
drop trigger if exists flockr_from_registration on public.event_registrations;
create trigger flockr_from_registration after insert or update of status, released_at on public.event_registrations
  for each row execute function public.flockr_from_registration();

/* ---------- live page functions ---------- */
create or replace function public.live_ip() returns text language sql stable set search_path to '' as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip',
    split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', 'unknown'), ',', 1)) $$;

/* what this phone may see. A pass works on the 3 phones that used it most recently. */
create or replace function public.live_me(p_slug text, p_device text) returns json language plpgsql stable security definer set search_path to 'public' as $$
declare a live_access; r event_registrations; s live_streams; m flockr_members; code text;
begin
  select * into a from live_access where slug = p_slug and device = p_device;
  if not found then return json_build_object('ok', false); end if;
  if (select count(*) from live_access x where x.slug = p_slug and x.reg_id = a.reg_id and x.created_at > a.created_at) >= 3 then
    return json_build_object('ok', false, 'error', 'moved'); end if;
  select * into r from event_registrations where id = a.reg_id and status = 'confirmed' and released_at is null;
  if not found then return json_build_object('ok', false); end if;
  select * into s from live_streams where slug = p_slug;
  select fm.* into m from flockr_members fm join flockr_groups g on g.id = fm.group_id where g.event = r.event and fm.email = lower(trim(r.email)) and fm.left_at is null;
  select g.code into code from flockr_groups g where g.event = r.event;
  return json_build_object('ok', true, 'name', split_part(trim(r.name), ' ', 1), 'online', r.mode = 'online',
    'video', case when s.video_on then s.video_id end, 'meet', case when s.meet_on then s.meet_link end, 'delay', coalesce(s.delay_s, 0),
    'saves', coalesce(s.save_goals, false), 'flockr', case when m.id is not null and s.save_goals then '/flockr/' || code || '?me=' || m.token end);
end $$;

create or replace function public.live_enter(p_slug text, p_device text, p_code text, p_email text default null, p_phone text default null) returns json
language plpgsql security definer set search_path to 'public' as $$
declare s live_streams; r uuid; v_ip text := left(live_ip(), 64); c text := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g')); f json;
begin
  if length(coalesce(p_device,'')) < 16 then return json_build_object('ok', false, 'error', 'device'); end if;
  select * into s from live_streams where slug = p_slug;
  if not found then return json_build_object('ok', false, 'error', 'closed'); end if;
  if (select count(*) from live_fails where live_fails.ip = v_ip and created_at > now() - interval '10 minutes') >= 40 then
    return json_build_object('ok', false, 'error', 'too_many'); end if;
  if coalesce(p_email,'') <> '' then
    f := find_pass(s.event, p_email, p_phone);
    if not (f ->> 'ok')::boolean then return json_build_object('ok', false, 'error', f ->> 'error'); end if;
    c := upper(regexp_replace(f -> 'pass' ->> 'code', '[^A-Za-z0-9]', '', 'g'));
  end if;
  if length(c) >= 4 then
    -- passes for event 'practice' open the practice copy only, never the real session
    select id into r from event_registrations where (event = s.event or (p_slug = 'practice' and event = 'practice')) and status = 'confirmed' and released_at is null
      and (upper(regexp_replace(pass_code, '[^A-Za-z0-9]', '', 'g')) = c or upper(split_part(pass_code, '-', 2)) = c) limit 1;
  end if;
  if r is null then insert into live_fails(ip) values (v_ip); return json_build_object('ok', false, 'error', 'not_found'); end if;
  insert into live_access(slug, device, reg_id) values (p_slug, left(p_device,64), r)
    on conflict (slug, device) do update set reg_id = excluded.reg_id, created_at = now();
  return live_me(p_slug, left(p_device,64));
end $$;

/* puts the goal card on their Flockr profile. Leaves the profile alone once they've edited it there. */
create or replace function public.live_save(p_slug text, p_device text, p_answers jsonb) returns json language plpgsql security definer set search_path to 'public' as $$
declare me json := live_me(p_slug, p_device); n int;
begin
  if not (me ->> 'ok')::boolean or not coalesce((me ->> 'saves')::boolean, false) then return json_build_object('ok', false); end if;
  update flockr_members m set
    goal = coalesce(nullif(left(trim(p_answers ->> 'first30'),220),''), m.goal), proof = coalesce(nullif(left(trim(p_answers ->> 'measure'),220),''), m.proof),
    daily = coalesce(nullif(left(trim(p_answers ->> 'system'),220),''), m.daily), why = coalesce(nullif(left(trim(p_answers ->> 'why'),220),''), m.why),
    big_goal = coalesce(nullif(left(trim(p_answers ->> 'goal'),220),''), m.big_goal), big_when = coalesce(nullif(left(trim(p_answers ->> 'when'),60),''), m.big_when),
    person_name = coalesce(nullif(left(trim(p_answers ->> 'person'),40),''), m.person_name),
    buddy_ok = case p_answers ->> 'community' when 'yes' then true when 'no' then false else m.buddy_ok end, updated_at = now()
  from live_access a join event_registrations r on r.id = a.reg_id, flockr_groups g
  where a.slug = p_slug and a.device = p_device and g.event = r.event and m.group_id = g.id and m.email = lower(trim(r.email)) and m.goal_edited_at is null;
  get diagnostics n = row_count;
  return json_build_object('ok', n > 0);
end $$;

create or replace function public.live_stream_get(p_slug text, p_pin text) returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not goalcard_check(p_slug, p_pin) then raise exception 'Wrong PIN'; end if;
  return (select json_build_object('video_id', s.video_id, 'video_on', s.video_on, 'meet_link', s.meet_link, 'meet_on', s.meet_on, 'delay_s', s.delay_s,
    'online_in', (select count(distinct a.reg_id) from live_access a join event_registrations r on r.id = a.reg_id where a.slug = p_slug and r.mode = 'online'),
    'online_total', (select count(*) from event_registrations where event = s.event and mode = 'online' and status = 'confirmed' and released_at is null))
    from live_streams s where s.slug = p_slug);
end $$;
create or replace function public.live_stream_save(p_slug text, p_pin text, p_video_id text, p_video_on boolean, p_meet_link text, p_meet_on boolean, p_delay int) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  if not goalcard_check(p_slug, p_pin) then raise exception 'Wrong PIN'; end if;
  if coalesce(p_video_id,'') !~ '^([A-Za-z0-9_-]{11})?$' then raise exception 'That does not look like a YouTube link'; end if;
  if coalesce(p_meet_link,'') !~ '^(https://[^\s"<>]+)?$' then raise exception 'The backup link must start with https://'; end if;
  update live_streams set video_id = nullif(p_video_id,''), video_on = coalesce(p_video_on,false), meet_link = nullif(p_meet_link,''), meet_on = coalesce(p_meet_on,false),
    delay_s = greatest(0, least(60, coalesce(p_delay,5))), updated_at = now() where slug = p_slug;
  update goalcard_events set updated_at = now() where slug = p_slug;
  return live_stream_get(p_slug, p_pin);
end $$;

/* ---------- presentations: pick which one /live shows. The church session is not in here; it keeps its own pages at /card ---------- */
create table if not exists public.live_decks (id text primary key, name text not null, body jsonb not null, updated_at timestamptz not null default now());
alter table public.live_decks enable row level security;
revoke all on public.live_decks from anon, authenticated;
alter table public.live_streams add column if not exists deck text references public.live_decks(id) on delete set null;
create or replace function public.live_deck_body(e public.goalcard_events) returns jsonb language sql immutable set search_path to '' as $$
  select jsonb_build_object('title',e.title,'intro',e.intro,'steps',e.steps,'wall_ref',e.wall_ref,'wall_verse',e.wall_verse,'logo_url',e.logo_url,'intro_notes',e.intro_notes,'reveal_notes',e.reveal_notes,'opts',e.opts) $$;
create or replace function public.live_deck_list(p_slug text, p_pin text) returns json language plpgsql security definer set search_path to 'public' as $$
begin
  if not goalcard_check(p_slug, p_pin) then raise exception 'Wrong PIN'; end if;
  return (select coalesce(json_agg(json_build_object('id', d.id, 'name', d.name, 'cards', jsonb_array_length(d.body -> 'steps'), 'on', d.id = s.deck) order by d.updated_at desc), '[]'::json)
    from live_decks d, live_streams s where s.slug = p_slug);
end $$;
/* loads a presentation and starts it from the beginning */
create or replace function public.live_deck_pick(p_slug text, p_pin text, p_deck text) returns void language plpgsql security definer set search_path to 'public' as $$
declare b jsonb;
begin
  if not goalcard_check(p_slug, p_pin) then raise exception 'Wrong PIN'; end if;
  select body into b from live_decks where id = p_deck; if b is null or not exists (select 1 from live_streams where slug = p_slug) then raise exception 'Not found'; end if;
  update goalcard_events set title = b ->> 'title', intro = b ->> 'intro', steps = b -> 'steps', wall_ref = b ->> 'wall_ref', wall_verse = b ->> 'wall_verse', logo_url = b ->> 'logo_url',
    intro_notes = b ->> 'intro_notes', reveal_notes = b ->> 'reveal_notes', opts = b -> 'opts', current_step = 0, free_mode = false, timer_end = null, updated_at = now() where slug = p_slug;
  delete from goalcard_votes where slug = p_slug;
  update live_streams set deck = p_deck where slug = p_slug;
end $$;
/* keeps edits made on the remote; with a name, saves them as a new presentation instead */
create or replace function public.live_deck_keep(p_slug text, p_pin text, p_name text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare v text := nullif(left(trim(coalesce(p_name,'')),60),''); k text;
begin
  if not goalcard_check(p_slug, p_pin) then raise exception 'Wrong PIN'; end if;
  if v is null then
    update live_decks d set body = live_deck_body(e), updated_at = now() from goalcard_events e, live_streams s where e.slug = p_slug and s.slug = p_slug and d.id = s.deck;
  else
    if not exists (select 1 from live_streams where slug = p_slug) or (select count(*) from live_decks) >= 50 then raise exception 'Not saved'; end if;
    k := replace(gen_random_uuid()::text, '-', '');
    insert into live_decks(id, name, body) select k, v, live_deck_body(e) from goalcard_events e where e.slug = p_slug;
    update live_streams set deck = k where slug = p_slug;
  end if;
end $$;

/* ---------- set up Session 07 ---------- */
insert into public.live_decks (id,name,body) select '19dec','Do the scary thing (19 Dec draft)', public.live_deck_body(e) from public.goalcard_events e where slug='live' on conflict do nothing;
insert into public.live_streams (slug,event,meet_link,save_goals)
  select s, 'fwg-07', (select online_link from public.events where code='fwg-07'), s='live' from unnest(array['live','practice']) s on conflict do nothing;
insert into public.flockr_groups (code,name,event,starts_on,days,buddies_from) values ('FWG07','Flockr 07','fwg-07','2026-12-28',30,'2027-01-04') on conflict do nothing;
insert into public.flockr_members (group_id,reg_id,name,email,phone,big_goal)
  select g.id, r.id, trim(regexp_replace(coalesce(nullif(trim(r.name),''),'Friend'), '\s+', ' ', 'g')), lower(trim(r.email)), r.phone, nullif(trim(coalesce(r.goal,'')),'')
  from public.event_registrations r join public.flockr_groups g on g.event = r.event where r.status='confirmed' and r.released_at is null on conflict do nothing;
-- the old weekly page for FWG07 listed every attendee's name publicly; it has no members, so it closes
update public.squads set active = false, event = null where code = 'FWG07' and not exists (select 1 from public.squad_members m where m.squad_id = squads.id);

-- private storage for profile photos, daily photos and declaration videos; only reached through short-lived links
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('flockr','flockr',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','video/webm']) on conflict (id) do nothing;

-- hourly check; sends nothing until reminders are switched on in Admin
select cron.schedule('flockr-reminders', '2 * * * *', $c$
  select net.http_post(url := 'https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/flockr-api',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from public.private_settings where key='cron_key')),
    body := '{"a":"cron"}'::jsonb, timeout_milliseconds := 30000); $c$);
