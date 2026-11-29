-- Paid tickets for Forward with Genie: theme, in-room and online prices (₦, 0 = free), online join link.
alter table public.events
  add column if not exists theme text,
  add column if not exists subtitle text,
  add column if not exists blurb text,
  add column if not exists price_onsite integer not null default 0,
  add column if not exists price_online integer not null default 0,
  add column if not exists online_link text;

alter table public.event_registrations
  add column if not exists mode text not null default 'onsite',
  add column if not exists amount integer not null default 0,
  add column if not exists pay_ref text,
  add column if not exists paid_at timestamptz,
  add column if not exists status text not null default 'confirmed';
create unique index if not exists event_registrations_pay_ref_key on public.event_registrations(pay_ref) where pay_ref is not null;

CREATE OR REPLACE FUNCTION public.public_site()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('code',code,'title',title,'session',session,'starts_at',starts_at,'ends_at',ends_at,
        'venue',venue,'venue_short',venue_short,'address',address,'maps',maps,'capacity',capacity,'registration_open',registration_open,
        'theme',theme,'subtitle',subtitle,'blurb',blurb,'price_onsite',price_onsite,'price_online',price_online) order by starts_at)
        from events where published), '[]'::jsonb),
    'settings', coalesce((select jsonb_object_agg(key, value) from public_settings), '{}'::jsonb),
    'squad', (select code from squads where active and code <> 'ZZTEST' order by created_at desc limit 1)
  );
$function$;
