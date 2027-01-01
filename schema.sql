-- RN | Run once in a new Supabase project using SQL Editor.
-- These are permanent RN profile IDs. Supabase assigns separate login IDs.
begin;

create table public.members (
  id uuid primary key,
  payer text not null unique check (payer in ('Raj', 'Nirali')),
  auth_user_id uuid unique references auth.users(id) on delete set null
);

insert into public.members (id, payer) values
  ('40c35d30-0b88-4b23-a116-3c2c0b25c263', 'Raj'),
  ('83b15739-d743-49d6-b37e-5dc5d6d19767', 'Nirali');

alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
create policy self on public.members for select to authenticated
  using (auth_user_id = (select auth.uid()));

create table public.ledger (
  id text primary key,
  data jsonb not null
);
alter table public.ledger enable row level security;
revoke all on public.ledger from anon, authenticated;
grant select, insert, update, delete on public.ledger to authenticated;
create policy household on public.ledger for all to authenticated
  using (exists (select 1 from public.members where auth_user_id = (select auth.uid())))
  with check (exists (select 1 from public.members where auth_user_id = (select auth.uid())));

alter publication supabase_realtime add table public.ledger;
commit;

-- Link the accounts after creating both users in Authentication > Users.
-- In Table Editor > members, paste each login UID into auth_user_id.
-- Alternatively replace the two placeholders below and run only these
-- two UPDATE statements without the leading comment markers.
-- update public.members set auth_user_id = 'RAJ_AUTH_UID' where payer = 'Raj';
-- update public.members set auth_user_id = 'NIRALI_AUTH_UID' where payer = 'Nirali';
