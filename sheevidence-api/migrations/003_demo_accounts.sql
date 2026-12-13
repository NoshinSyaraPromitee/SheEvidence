-- SheEvidence migration 003: demo accounts for judges (deleted after 24 hours).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
create table if not exists demo_accounts (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);
create index if not exists demo_accounts_created on demo_accounts(created_at);
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on demo_accounts from anon, authenticated';
  end if;
end $$;