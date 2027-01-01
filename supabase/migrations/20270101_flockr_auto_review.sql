-- Forms get an answer within about a minute (function flockr-review). Genie can switch it off in admin, Settings: "Answer forms straight away".
-- People who began their form before we started can still pay for the first 7 days.
alter table fk_challengers add column if not exists auto_seen timestamptz, add column if not exists auto_do text, add column if not exists auto_n int not null default 0;
create or replace function public.fk_join_guard() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v jsonb; begin select value into v from public_settings where key='flockr_app';
 if not coalesce((v->>'signups')::boolean,false) or (now() at time zone 'Africa/Lagos')::date>=(v->>'starts_on')::date+7 then raise exception 'Flockr joining is closed'; end if; return new; end $$;
create or replace function public.fk_app() returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('open',coalesce((a.value->>'open')::boolean,false),'signups',coalesce((a.value->>'signups')::boolean,false) and not fk_begun(),'community',coalesce((a.value->>'community')::boolean,false),'auto',coalesce((a.value->>'auto')::boolean,false),'starts_on',a.value->>'starts_on','waitlist',fk_begun(),'next_on',fk_next_month(),
    'price',coalesce((select (value->>'price')::int from public_settings where key='flockr'),15000)) from public_settings a where a.key='flockr_app' $$;
create or replace function public.fk_auto_on(p_on boolean) returns json language plpgsql security definer set search_path to 'public' as $$
begin if not fk_is_admin() then return json_build_object('ok',false); end if; update public_settings set value=value||jsonb_build_object('auto',coalesce(p_on,false)),updated_at=now() where key='flockr_app'; return json_build_object('ok',true); end $$;
-- the same as fk_review, for the function only. Does nothing if the form changed or a coach answered first. 'hold' leaves it for Genie and tells him.
create or replace function public.fk_auto_review(p_id uuid, p_sent timestamptz, p_do text, p_note text default null, p_goal text default null) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare c fk_challengers; s date; t date:=(now() at time zone 'Africa/Lagos')::date; begin
 if p_do not in ('approved','changes','hold') or (p_do='changes' and coalesce(trim(p_note),'')='') then return false; end if;
 update fk_challengers set auto_seen=submitted_at,auto_do=p_do,auto_n=auto_n+case when p_do='changes' then 1 else 0 end,
   review=case when p_do='hold' then review else p_do end, review_note=case p_do when 'changes' then left(trim(p_note),600) when 'approved' then null else review_note end,
   reviewed_at=case when p_do='hold' then reviewed_at else now() end, goal_raw=coalesce(nullif(trim(p_goal),''),goal_raw), goal_summary=coalesce(nullif(trim(p_goal),''),goal_summary)
 where id=p_id and review='waiting' and submitted_at=p_sent and signature is not null and auto_seen is distinct from submitted_at returning * into c;
 if c.id is null then return false; end if;
 if p_do='hold' then perform fk_task('signup',jsonb_build_object('id',c.id)); return true; end if;
 select (value->>'starts_on')::date into s from public_settings where key='flockr_app';
 if p_do='approved' and not c.owner and not c.tester and t>s and not exists(select 1 from fk_uploads where challenger_id=c.id) then
   update fk_challengers set start_date=(t+time '06:00') at time zone 'Africa/Lagos',duration=greatest(1,28-(t-s)) where id=c.id; end if;
 perform fk_task('review',jsonb_build_object('id',c.id)); return true; end $$;
revoke all on function public.fk_auto_review(uuid,timestamptz,text,text,text) from public,anon,authenticated; grant execute on function public.fk_auto_review(uuid,timestamptz,text,text,text) to service_role;
-- asks the function to read what's waiting. Runs the moment a form is sent, and every minute in case the first try failed
create or replace function public.fk_auto_go() returns void language plpgsql security definer set search_path to 'public' as $$
declare s text; begin
 if not coalesce((select (value->>'auto')::boolean from public_settings where key='flockr_app'),false) then return; end if;
 if not exists(select 1 from fk_challengers where review='waiting' and signature is not null and not owner and not tester and not removed and auto_seen is distinct from submitted_at) then return; end if;
 select value into s from app_settings where key='webhook_secret'; if s is null then return; end if;
 perform net.http_post(url:='https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/flockr-review',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('secret',s),timeout_milliseconds:=55000); end $$;
revoke all on function public.fk_auto_go() from public,anon,authenticated;
create or replace function public.fk_auto_send() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin if new.review='waiting' and new.submitted_at is distinct from old.submitted_at then perform fk_auto_go(); end if; return null; end $$;
create or replace trigger fk_auto_send after update of submitted_at on fk_challengers for each row execute function fk_auto_send();
