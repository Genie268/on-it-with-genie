-- Flockr launch: about-you details, review stages, goal lock with an appeal, home screen tracking, the 28 January ending.
-- Also fixes the sign-up fault when the same respected person is entered again. Nothing is deleted.
alter table fk_challengers add column if not exists city text, add column if not exists state text, add column if not exists gender text,
  add column if not exists birthday text check (birthday ~ '^\d\d-\d\d$'), add column if not exists reading_at timestamptz,
  add column if not exists installed_at timestamptz, add column if not exists app_seen_at timestamptz, add column if not exists install_os text,
  add column if not exists install_asked int not null default 0, add column if not exists goal_request jsonb, add column if not exists finish jsonb;

create or replace function fk_protect() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if current_user not in ('anon','authenticated') then return new; end if;
  if tg_op='INSERT' then new.payment_status:='pending'; new.payment_ref:=null; new.amount_paid:=0; new.access_code:=null; new.owner:=false; new.tester:=false; new.member_id:=null; new.token:=gen_random_uuid(); new.review:=null; new.review_note:=null; new.reviewed_at:=null; new.reading_at:=null; new.goal_request:=null; new.finish:=null;
  else new.payment_status:=old.payment_status; new.payment_ref:=old.payment_ref; new.amount_paid:=old.amount_paid; new.access_code:=old.access_code;
    new.owner:=old.owner; new.tester:=old.tester; new.token:=old.token; new.member_id:=old.member_id; new.removed:=old.removed; new.coach_id:=old.coach_id; new.review:=old.review; new.review_note:=old.review_note; new.reviewed_at:=old.reviewed_at; new.submitted_at:=old.submitted_at;
    new.reading_at:=old.reading_at; new.goal_request:=old.goal_request; new.finish:=old.finish;
    if not fk_is_admin() then
      new.start_date:=old.start_date; new.duration:=old.duration;
      if old.review='approved' then new.goal_raw:=old.goal_raw; new.goal_summary:=old.goal_summary; new.daily:=old.daily; new.why:=old.why; new.person_name:=old.person_name; new.form:=old.form; new.signature:=old.signature; new.proof_description:=old.proof_description; end if;
    end if;
  end if;
  return new;
end $f$;

create or replace function fk_goal_lock() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if current_user in ('anon','authenticated') and not fk_is_admin() then new.goal_raw:=old.goal_raw; new.goal_summary:=old.goal_summary; new.proof_description:=old.proof_description; end if;
  return new;
end $f$;
create or replace trigger fk_goal_lock before update on fk_goals for each row execute function fk_goal_lock();

create or replace function fk_setup(p_token uuid, p jsonb) returns json language plpgsql security definer set search_path to 'public' as $f$
declare c fk_challengers; own fk_challengers; w fk_witnesses; was text; ph text:=regexp_replace(coalesce(p->>'personPhone',''),'\D','','g'); em text:=lower(trim(coalesce(p->>'personEmail',''))); pn text:=left(trim(coalesce(p->>'person','')),80); begin
  select * into own from fk_challengers where token=p_token and not removed for update; if not found or not (own.owner or own.tester or fk_is_open()) then return json_build_object('ok',false); end if;
  if own.review='approved' then return json_build_object('ok',false,'error','locked'); end if;
  if length(pn)<2 or length(ph) not between 9 and 15 or em !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then return json_build_object('ok',false,'error','person'); end if;
  if em=lower(coalesce(own.email,'')) or right(ph,9)=right(regexp_replace(coalesce(own.phone,''),'\D','','g'),9) then return json_build_object('ok',false,'error','self'); end if;
  if length(trim(coalesce(p->>'city','')))<2 or length(trim(coalesce(p->>'state','')))<2 or coalesce(p->>'gender','') not in ('Male','Female') or coalesce(p->>'birthday','') !~ '^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then return json_build_object('ok',false,'error','you'); end if;
  was:=own.review;
  update fk_challengers set goal_raw=left(p->>'goal',600),goal_summary=left(p->>'goal',600),measure=left(p->>'measure',400),daily=left(p->>'daily',400),proof_description=left(p->>'daily',400),why=left(p->>'why',600),avoiding=left(p->>'avoiding',600),
    threat=left(p->>'threat',400),if_then=left(p->>'ifThen',400),person_name=pn,shares=true,form=case when length((p->'form')::text)<6000 then p->'form' else form end,proof_methods='{photo,note,link,voice}',proof_type='output',signature=left(p->>'sig',120),timezone=coalesce(left(p->>'tz',60),timezone),
    city=left(trim(p->>'city'),80),state=left(trim(p->>'state'),60),gender=p->>'gender',birthday=p->>'birthday',review='waiting',reading_at=null,submitted_at=now()
  where id=own.id and coalesce(review,'') not in ('next','declined') and coalesce(trim(p->>'goal'),'')<>'' and coalesce(trim(p->>'sig'),'')<>'' returning * into c;
  if c.id is null then return json_build_object('ok',false); end if;
  update fk_goals set goal_raw=c.goal_raw,goal_summary=c.goal_summary,proof_description=c.daily,threat=c.threat where challenger_id=c.id and slot=1;
  -- the person they respect: reuse the row that already has this email or phone
  select * into w from fk_witnesses where challenger_id=c.id and (lower(witness_email)=em or witness_phone=ph) order by (lower(coalesce(witness_email,''))=em) desc,(status='accepted') desc,invited_at desc limit 1;
  update fk_witnesses set status='revoked' where challenger_id=c.id and status='pending' and id is distinct from w.id;
  update fk_witnesses set witness_phone=case when witness_email is null then 'old-'||id else null end where challenger_id=c.id and witness_phone=ph and id is distinct from w.id;
  if w.id is null then insert into fk_witnesses(challenger_id,witness_name,witness_phone,witness_email,depth,status,invited_at) values(c.id,pn,ph,em,'signal','pending',now());
  elsif lower(coalesce(w.witness_email,''))=em then update fk_witnesses set witness_name=pn,witness_phone=ph,status=case when status in ('revoked','declined') then 'pending' else status end where id=w.id;
  else update fk_witnesses set witness_name=pn,witness_phone=ph,witness_email=em,status='pending',responded_at=null,witness_challenger_id=null,invite_token=gen_random_uuid()::text,invited_at=now() where id=w.id; end if;
  if was is distinct from 'waiting' and not coalesce(c.owner,false) then perform fk_task('signup',jsonb_build_object('id',c.id)); end if;
  return json_build_object('ok',true,'review',c.review);
end $f$;

create or replace function fk_review(p_id uuid, p_do text, p_note text default null) returns json language plpgsql security definer set search_path to 'public' as $f$
declare c fk_challengers; s date; t date:=(now() at time zone 'Africa/Lagos')::date; begin
 if not fk_is_admin() then return json_build_object('ok',false); end if;
 if p_do not in ('approved','changes','next','declined') or (p_do='changes' and coalesce(trim(p_note),'')='') then return json_build_object('ok',false); end if;
 update fk_challengers set review=p_do,review_note=nullif(left(trim(coalesce(p_note,'')),600),''),reviewed_at=now() where id=p_id and signature is not null and review is distinct from p_do returning * into c;
 if c.id is null then return json_build_object('ok',false); end if;
 -- accepted after the month began: they start today and still finish with everybody
 select (value->>'starts_on')::date into s from public_settings where key='flockr_app';
 if p_do='approved' and not c.owner and not c.tester and t>s and not exists(select 1 from fk_uploads where challenger_id=c.id) then
   update fk_challengers set start_date=(t+time '06:00') at time zone 'Africa/Lagos',duration=greatest(1,28-(t-s)) where id=c.id; end if;
 perform fk_task('review',jsonb_build_object('id',c.id)); return json_build_object('ok',true); end $f$;

create or replace function fk_restart() returns json language plpgsql security definer set search_path to 'public' as $f$
declare i uuid; begin select id into i from fk_challengers where token=fk_hdr('x-flockr-token') and (owner or tester); if i is null then return json_build_object('ok',false); end if;
 update fk_challengers set signature=null,goal_raw=null,goal_summary=null,measure=null,daily=null,proof_description=null,why=null,avoiding=null,threat=null,if_then=null,person_name=null,form=null,review=null,review_note=null,reviewed_at=null,submitted_at=null,reading_at=null,goal_request=null,finish=null where id=i;
 delete from fk_goals where challenger_id=i; update fk_witnesses set status='revoked' where challenger_id=i and status='pending'; delete from fk_witnesses where challenger_id=i and status='revoked' and (select tester from fk_challengers where id=i); return json_build_object('ok',true); end $f$;

create or replace function fk_reading(p_id uuid) returns json language plpgsql security definer set search_path to 'public' as $f$
begin if not fk_is_admin() then return json_build_object('ok',false); end if;
 update fk_challengers set reading_at=now() where id=p_id and review='waiting' and reading_at is null; return json_build_object('ok',true); end $f$;

create or replace function fk_goal_ask(p_goal text, p_daily text, p_why text) returns json language plpgsql security definer set search_path to 'public' as $f$
declare c fk_challengers; r jsonb; begin
 select * into c from fk_challengers where id=fk_me() and review='approved' for update; if c.id is null then return json_build_object('ok',false); end if;
 if length(trim(coalesce(p_goal,'')))<4 or length(trim(coalesce(p_why,'')))<3 then return json_build_object('ok',false,'error','short'); end if;
 if c.goal_request->>'state'='waiting' then return json_build_object('ok',true,'request',c.goal_request); end if;
 r:=jsonb_build_object('goal',left(trim(p_goal),600),'daily',left(coalesce(nullif(trim(p_daily),''),c.daily),400),'why',left(trim(p_why),600),'at',now(),'state','waiting');
 update fk_challengers set goal_request=r where id=c.id; perform fk_task('goalask',jsonb_build_object('id',c.id)); return json_build_object('ok',true,'request',r); end $f$;

create or replace function fk_goal_answer(p_id uuid, p_ok boolean, p_note text default null) returns json language plpgsql security definer set search_path to 'public' as $f$
declare c fk_challengers; r jsonb; begin if not fk_is_admin() then return json_build_object('ok',false); end if;
 select * into c from fk_challengers where id=p_id and goal_request->>'state'='waiting' for update; if c.id is null then return json_build_object('ok',false); end if;
 r:=c.goal_request||jsonb_build_object('state',case when p_ok then 'yes' else 'no' end,'note',nullif(left(trim(coalesce(p_note,'')),600),''),'answered',now(),'old',c.goal_raw);
 update fk_challengers set goal_request=r where id=c.id;
 if p_ok then update fk_challengers set goal_raw=r->>'goal',goal_summary=r->>'goal',daily=r->>'daily',proof_description=r->>'daily' where id=c.id;
   update fk_goals set goal_raw=r->>'goal',goal_summary=r->>'goal',proof_description=r->>'daily' where challenger_id=c.id and slot=1; end if;
 perform fk_task('goalanswer',jsonb_build_object('id',c.id)); return json_build_object('ok',true); end $f$;

create or replace function fk_phone(p_do text, p_os text default null) returns json language plpgsql security definer set search_path to 'public' as $f$
begin
 if p_do='open' then update fk_challengers set installed_at=coalesce(installed_at,now()),app_seen_at=now(),install_os=left(p_os,20) where token=fk_hdr('x-flockr-token') and not removed;
 elsif p_do='ask' then update fk_challengers set install_asked=install_asked+1,install_os=coalesce(install_os,left(p_os,20)) where token=fk_hdr('x-flockr-token') and not removed;
 else return json_build_object('ok',false); end if; return json_build_object('ok',found); end $f$;

create or replace function fk_finish(p_result text, p_words text, p_next boolean) returns json language plpgsql security definer set search_path to 'public' as $f$
declare c fk_challengers; r jsonb; begin
 select * into c from fk_challengers where id=fk_me(); if c.id is null or p_result not in ('yes','most','no') or p_result is null then return json_build_object('ok',false); end if;
 if (now() at time zone 'Africa/Lagos')::date < (c.start_date at time zone 'Africa/Lagos')::date+c.duration-1 then return json_build_object('ok',false,'error','early'); end if;
 r:=jsonb_build_object('result',p_result,'words',left(trim(coalesce(p_words,'')),600),'next',coalesce(p_next,false),'at',now()); update fk_challengers set finish=r where id=c.id; return json_build_object('ok',true,'finish',r); end $f$;

-- Community stays shut until Genie opens it (admin > Settings). Only the owner can look around before that.
create or replace function fk_comm_ok(p_id uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select (value->>'community')::boolean from public_settings where key='flockr_app'),false) or exists(select 1 from fk_challengers where id=p_id and owner) $f$;
create or replace function fk_comm_open(p_on boolean) returns json language plpgsql security definer set search_path to 'public' as $f$
begin if not fk_is_admin() then return json_build_object('ok',false); end if; update public_settings set value=value||jsonb_build_object('community',coalesce(p_on,false)),updated_at=now() where key='flockr_app'; return json_build_object('ok',true); end $f$;
create or replace function fk_app() returns json language sql stable security definer set search_path to 'public' as $f$
  select json_build_object('open',coalesce((a.value->>'open')::boolean,false),'signups',coalesce((a.value->>'signups')::boolean,false) and not fk_begun(),'community',coalesce((a.value->>'community')::boolean,false),'starts_on',a.value->>'starts_on','waitlist',fk_begun(),'next_on',fk_next_month(),
    'price',coalesce((select (value->>'price')::int from public_settings where key='flockr'),15000)) from public_settings a where a.key='flockr_app' $f$;
create or replace function fk_feed(p_before timestamptz default null, p_member uuid default null, p_topic text default null) returns json language plpgsql stable security definer set search_path to 'public' as $f$
declare me uuid:=fk_me(); d date:=(now() at time zone 'Africa/Lagos')::date; q text; first boolean:=p_before is null and p_member is null; begin
  if me is null then return json_build_object('ok',false); end if;
  if p_member is distinct from me and not fk_comm_ok(me) then return json_build_object('ok',false,'locked',true,'total',(select count(*) from fk_challengers where not removed and review='approved')); end if;
  if first then q:=fk_question(); end if;
  return json_build_object('ok',true,'theme',(select value from public_settings where key='flockr_theme'),
   'today',(select count(distinct u.challenger_id) from fk_uploads u join fk_challengers c on c.id=u.challenger_id and not c.removed and c.review='approved' where (u.created_at at time zone 'Africa/Lagos')::date=d),
   'total',(select count(*) from fk_challengers where not removed and review='approved'),'faces','[]'::json,
   'people',case when first then fk_people(me) end,
   'ask',case when q is not null then json_build_object('q',q,'n',(select count(distinct member_id) from fk_posts where ask=q and not hidden and created_at>now()-interval '3 days'),'mine',exists(select 1 from fk_posts where ask=q and member_id=me and not hidden and created_at>now()-interval '3 days')) end,
   'posts',(select coalesce(json_agg(fk_post_json(q2,me) order by (first and q2.pinned) desc,q2.created_at desc),'[]') from (select p.* from fk_posts p join fk_challengers c on c.id=p.member_id and not c.removed where p.kind<>'genie' and not p.hidden
      and (p_before is null or (p.created_at<p_before and not p.pinned)) and (p_member is null or p.member_id=p_member) and (p_topic is null or p.topic=p_topic or (p_topic='proof' and p.kind='proof')) order by (first and p.pinned) desc,p.created_at desc limit 20) q2));
end $f$;
