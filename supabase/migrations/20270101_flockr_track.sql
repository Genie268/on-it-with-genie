-- Each member's progress shows in the way that fits their goal (flk/js/track.js). fk_challengers.track:
-- { k:'count'|'wall'|'steps'|'daily', n:70, u:'bottles', v:'sold', i:'bottle', c:'plum', steps:[{t,d}], priv:true }
-- Set by function flockr-track when someone is accepted (or their goal changes). Genie can change it in admin > Approvals.
alter table fk_challengers add column if not exists track jsonb; alter table fk_uploads add column if not exists amount numeric;
create or replace function public.fk_prog(c fk_challengers, p_full boolean) returns json language plpgsql stable security definer set search_path to 'public' as $$
declare t jsonb:=coalesce(c.track,'{"k":"daily"}'); dn int:=greatest(0,(now() at time zone 'Africa/Lagos')::date-(c.start_date at time zone 'Africa/Lagos')::date+1); tot numeric; td numeric; w json; n numeric:=nullif((t->>'n')::numeric,0); hide boolean:=coalesce((t->>'priv')::boolean,false) and not p_full; begin
 select coalesce(sum(case when t->>'k'='wall' then greatest(1,coalesce(amount,1)) else coalesce(amount,0) end),0),max(amount) filter(where day_number=dn) into tot,td from fk_uploads where challenger_id=c.id;
 if t->>'k'='wall' then select coalesce(json_agg(json_build_object('d',x.day_number,'n',greatest(1,coalesce(x.amount,1)),'l',case when x.ok then concat_ws(' ',x.link_url,x.note) end,'img',case when x.ok and x.file_url ~* '\.(jpe?g|png|webp|gif)$' then x.file_url end) order by x.day_number),'[]') into w
   from (select u.*,(p_full or exists(select 1 from fk_posts p where p.upload_id=u.id and not p.hidden)) ok from fk_uploads u where u.challenger_id=c.id) x; end if;
 return json_build_object('k',t->>'k','u',t->>'u','v',t->>'v','i',t->>'i','c',t->>'c','priv',hide,'n',case when hide then 100 else n end,'total',case when hide then least(100,round(coalesce(tot*100/n,0))) else tot end,'today',case when p_full then td end,'steps',t->'steps','wall',w,
  'day',dn,'days',(select coalesce(json_agg(distinct day_number),'[]') from fk_uploads where challenger_id=c.id)); end $$;
revoke all on function public.fk_prog(fk_challengers,boolean) from public,anon,authenticated;
create or replace function public.fk_prog_me() returns json language sql stable security definer set search_path to 'public' as $$ select fk_prog(c,true) from fk_challengers c where c.id=fk_me() $$;
create or replace function public.fk_amount(p_day int, p_n numeric) returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid:=fk_me(); begin if me is null or p_n is null or p_n<0 or p_n>100000000 then return null; end if;
 update fk_uploads set amount=p_n where challenger_id=me and day_number=p_day; return fk_prog_me(); end $$;
-- the parts of one big thing. They write 2 to 6, once, and can change the words later. Ticks stay on parts that keep their words
create or replace function public.fk_steps(p_steps text[]) returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid:=fk_me(); o jsonb; s jsonb; begin select coalesce(track->'steps','[]') into o from fk_challengers where id=me and track->>'k'='steps'; if o is null then return null; end if;
 select jsonb_agg(jsonb_build_object('t',left(trim(x.t),80),'d',(select e->'d' from jsonb_array_elements(o) e where e->>'t'=left(trim(x.t),80) limit 1)) order by x.i) into s from unnest(p_steps) with ordinality x(t,i) where trim(coalesce(x.t,''))<>'';
 if coalesce(jsonb_array_length(s),0) not between 2 and 6 then return null; end if; update fk_challengers set track=track||jsonb_build_object('steps',s) where id=me; return fk_prog_me(); end $$;
create or replace function public.fk_step(p_i int, p_on boolean) returns json language plpgsql security definer set search_path to 'public' as $$
declare me uuid:=fk_me(); begin update fk_challengers c set track=jsonb_set(track,array['steps',p_i::text,'d'],case when p_on then to_jsonb(greatest(1,(now() at time zone 'Africa/Lagos')::date-(start_date at time zone 'Africa/Lagos')::date+1)) else 'null'::jsonb end) where id=me and p_i>=0 and track->'steps'->p_i is not null; return fk_prog_me(); end $$;
create or replace function public.fk_track_set(p_id uuid, p_track jsonb) returns json language plpgsql security definer set search_path to 'public' as $$
begin if not fk_is_admin() or coalesce(p_track->>'k','') not in ('count','wall','steps','daily') or (p_track->>'k' in('count','wall') and coalesce((p_track->>'n')::numeric,0)<=0) then return json_build_object('ok',false); end if;
 update fk_challengers set track=p_track||case when p_track->>'k'='steps' and track->'steps' is not null then jsonb_build_object('steps',track->'steps') else '{}' end where id=p_id; return json_build_object('ok',true); end $$;
-- a new goal gets a new way of showing it
create or replace function public.fk_track_reset() returns trigger language plpgsql set search_path to 'public' as $$ begin if new.goal_raw is distinct from old.goal_raw and new.track is not distinct from old.track then new.track:=null; end if; return new; end $$;
create or replace trigger fk_track_reset before update of goal_raw on fk_challengers for each row execute function fk_track_reset();
create or replace function public.fk_track_go() returns void language plpgsql security definer set search_path to 'public' as $$
declare s text; begin if not exists(select 1 from fk_challengers where review='approved' and not removed and goal_raw is not null and track is null) then return; end if;
 select value into s from app_settings where key='webhook_secret'; if s is null then return; end if;
 perform net.http_post(url:='https://vbafqulhbskaswkyjjdn.supabase.co/functions/v1/flockr-track',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('secret',s),timeout_milliseconds:=55000); end $$;
revoke all on function public.fk_track_go() from public,anon,authenticated;
-- other members see the same progress, without anything kept private; demo accounts don't count as people
do $m$ declare d text; n text; begin d:=pg_get_functiondef('fk_member'::regproc); n:=replace(d,'''day'',greatest(0,','''daily'',c.daily,''p'',fk_prog(c,false),''day'',greatest(0,'); if n=d then raise exception 'fk_member'; end if; execute n;
 d:=pg_get_functiondef('fk_feed'::regproc); n:=replace(d,'from fk_challengers where not removed and review=''approved'')','from fk_challengers where not removed and not tester and review=''approved'')'); if n=d then raise exception 'fk_feed'; end if; execute n; end $m$;
