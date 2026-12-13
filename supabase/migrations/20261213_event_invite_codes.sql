-- Personal invite codes (eugeneobo.com/events?ref=CODE) and the Inner Circle settings
alter table event_registrations add column if not exists invite_code text;
alter table event_sponsorships add column if not exists invite_code text;
create unique index if not exists event_registrations_invite_code on event_registrations(invite_code) where invite_code is not null;
create unique index if not exists event_sponsorships_invite_code on event_sponsorships(invite_code) where invite_code is not null;
create index if not exists event_registrations_ref on event_registrations(ref);
update event_registrations set invite_code =
  coalesce(nullif(left(regexp_replace(lower(split_part(trim(name),' ',1)),'[^a-z0-9]','','g'),12),''),'guest') || '-' ||
  substr(md5(random()::text || id::text), 1, 4)
where invite_code is null;
insert into public_settings(key, value, updated_at) values ('circle', '{"threshold":3,"name":"Inner Circle","perks":["A reserved seat at the front","A 15-minute call with me after the session","First to hear about the next session, before anyone else"]}'::jsonb, now())
on conflict (key) do nothing;
