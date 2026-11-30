-- "Who invited you?" search on the event form: past attendees, squad members, and names people already typed.
-- Shows the matched word + the other word's initial ("Mercy A."), needs 2+ letters, max 8 results.
create or replace function public.inviter_search(q text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with term as (select lower(trim(coalesce(q,''))) t),
  names as (
    select initcap(trim(name)) n from event_registrations where status = 'confirmed' and name is not null
    union all select initcap(trim(name)) from squad_members where name is not null
    union all select initcap(trim(invited_by)) from event_registrations where coalesce(trim(invited_by),'') <> ''
  ),
  parts as (select split_part(n,' ',1) a, split_part(n,' ',2) b from names where length(n) between 2 and 60),
  shown as (
    select distinct case when lower(a) like t || '%' then a || case when b <> '' then ' ' || upper(left(b,1)) || '.' else '' end
                         else b || ' ' || upper(left(a,1)) || '.' end as label
    from parts, term
    where length(t) >= 2 and (lower(a) like t || '%' or (b <> '' and lower(b) like t || '%'))
  )
  select coalesce(jsonb_agg(label order by label), '[]'::jsonb) from (select label from shown order by label limit 8) s;
$$;
revoke all on function public.inviter_search(text) from public;
grant execute on function public.inviter_search(text) to anon, authenticated;
