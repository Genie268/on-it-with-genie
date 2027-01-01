-- NOT APPLIED YET. Admin switch "Foreign cards and Apple Pay" (off until Paystack restores international payments).
create or replace function public.fk_app() returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object('open',coalesce((a.value->>'open')::boolean,false),'signups',coalesce((a.value->>'signups')::boolean,false) and not fk_begun(),'community',coalesce((a.value->>'community')::boolean,false),'auto',coalesce((a.value->>'auto')::boolean,false),'apple',coalesce((a.value->>'apple')::boolean,false),'starts_on',a.value->>'starts_on','waitlist',fk_begun(),'next_on',fk_next_month(),
    'price',coalesce((select (value->>'price')::int from public_settings where key='flockr'),15000)) from public_settings a where a.key='flockr_app' $$;
create or replace function public.fk_apple_on(p_on boolean) returns json language plpgsql security definer set search_path to 'public' as $$
begin if not fk_is_admin() then return json_build_object('ok',false); end if; update public_settings set value=value||jsonb_build_object('apple',coalesce(p_on,false)),updated_at=now() where key='flockr_app'; return json_build_object('ok',true); end $$;
