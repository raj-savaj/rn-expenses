-- Run after schema.sql. Every run generates a NEW code and disconnects old devices.
begin;
create schema if not exists rn_private;
revoke all on schema rn_private from public, anon, authenticated;
create table if not exists rn_private.access_key (
 singleton boolean primary key default true check(singleton),
 digest bytea not null
);
revoke all on rn_private.access_key from public, anon, authenticated;

-- No direct table access for phones. The function checks the private code on every call.
create or replace function public.rn_sync(
 pairing text, action_name text default 'read', record_id text default null,
 payload jsonb default null, page_start integer default 0
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
 if not exists (select 1 from rn_private.access_key where digest = sha256(convert_to(pairing,'UTF8'))) then
   raise exception 'Invalid pairing code' using errcode='42501';
 end if;
 if action_name='read' then
   return (select coalesce(jsonb_agg(r.data),'[]'::jsonb)
     from (select data from public.ledger order by id limit 500 offset page_start) r);
 elsif action_name='save' and payload->>'id'=record_id and jsonb_typeof(payload)='object' then
   insert into public.ledger(id,data) values(record_id,payload)
   on conflict(id) do update set data=excluded.data;
 elsif action_name='delete' then
   delete from public.ledger where id=record_id;
 else
   raise exception 'Invalid operation';
 end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.rn_sync(text,text,text,jsonb,integer) from public, authenticated;
grant execute on function public.rn_sync(text,text,text,jsonb,integer) to anon;
commit;

-- Copy the result privately to both phones. Only its digest is retained.
with secret as materialized (select gen_random_uuid()::text as code),
saved as (
 insert into rn_private.access_key(singleton,digest)
 select true,sha256(convert_to(code,'UTF8')) from secret
 on conflict(singleton) do update set digest=excluded.digest returning singleton
)
select code as private_pairing_code from secret, saved;
