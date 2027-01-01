-- Create Raj and Nirali in Authentication > Users before running.
create table public.members (id uuid primary key references auth.users, payer text unique check(payer in ('Raj','Nirali')));
alter table public.members enable row level security;
create policy self on public.members for select to authenticated using (id=auth.uid());
grant select on public.members to authenticated;
revoke insert,update,delete on public.members from authenticated,anon;
insert into public.members values ('RAJ_UUID','Raj'),('NIRALI_UUID','Nirali');
create table public.ledger (id text primary key, data jsonb not null);
alter table public.ledger enable row level security;
grant select,insert,update,delete on public.ledger to authenticated;
create policy household on public.ledger for all to authenticated using (exists(select from public.members where id=auth.uid())) with check (exists(select from public.members where id=auth.uid()));
alter publication supabase_realtime add table public.ledger;
