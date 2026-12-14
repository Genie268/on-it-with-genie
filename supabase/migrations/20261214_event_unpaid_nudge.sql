-- one gentle email to people who reach event checkout and don't pay (only rows created after nudge_since)
alter table public.event_registrations add column if not exists nudged_at timestamptz;
insert into public.private_settings(key, value, updated_at) values ('nudge_since', to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"'), now())
on conflict (key) do update set value = excluded.value, updated_at = now();
