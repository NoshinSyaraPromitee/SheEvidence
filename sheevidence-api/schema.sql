-- SheEvidence database. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- The API connects as the database owner and checks ownership on every request.
-- Row Level Security is also on, so the public anon key can never read these tables directly.

create extension if not exists pgcrypto;

create table if not exists incidents (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  title text not null default '',
  category text not null check (category in ('harassment','threats','digital_abuse','fraud','workplace','other')),
  narrative text not null default '',
  occurred_at date,
  date_precision text not null default 'unknown' check (date_precision in ('exact','approximate','unknown')),
  status text not null default 'draft' check (status in ('draft','ready')),
  region_code text check (region_code in ('dhaka','chattogram','rajshahi','khulna','barishal','sylhet','rangpur','mymensingh')),
  share_anonymized boolean not null default false,
  involved_accounts text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists incidents_owner on incidents(owner_user_id, created_at desc);

create table if not exists evidence_items (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  owner_user_id uuid not null,
  object_key text not null,
  original_filename text not null,
  mime text not null,
  size_bytes integer not null,
  sha256 text not null,          -- computed by the server from the stored bytes
  sha256_client text not null,   -- computed in the browser before upload
  sha256_match boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists evidence_incident on evidence_items(incident_id);

create table if not exists ai_artifacts (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  evidence_id uuid references evidence_items(id) on delete cascade,
  artifact_type text not null check (artifact_type in ('ocr','timeline')),
  status text not null default 'done' check (status in ('processing','done','failed')),
  model text not null default '',
  text text not null default '',           -- machine output, never overwritten
  edited_text text,                         -- the user's correction
  review_status text not null default 'needs_review',
  events jsonb not null default '[]',
  rejected jsonb not null default '[]',
  summary text not null default '',
  summary_status text not null default 'needs_review',
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists artifacts_incident on ai_artifacts(incident_id, artifact_type);

create table if not exists report_exports (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  object_key text not null,
  approved_fields jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  purpose text not null,
  version text not null,
  created_at timestamptz not null default now()
);
create index if not exists consent_user on consent_records(user_id, purpose);

-- Append-only chain of custody (the audit log for evidence)
create table if not exists custody_events (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  evidence_id uuid not null,
  action text not null,
  detail text,
  at timestamptz not null default clock_timestamp()
);
create index if not exists custody_incident on custody_events(incident_id, at);

create table if not exists journeys (
  incident_id uuid primary key references incidents(id) on delete cascade,
  steps jsonb not null default '[]',
  reference_no text not null default '',
  submitted_to text not null default '',
  follow_up_on date,
  updated_at timestamptz not null default now()
);

create table if not exists shares (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  evidence_ids uuid[] not null,
  recipient_label text not null,
  token text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  access_log jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table if not exists witness_invites (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references incidents(id) on delete cascade,
  label text not null,
  token text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists witness_statements (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references witness_invites(id) on delete cascade,
  incident_id uuid not null references incidents(id) on delete cascade,
  witness_name text,
  statement text not null,
  submitted_at timestamptz not null default now()
);

create table if not exists witness_files (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid not null references witness_statements(id) on delete cascade,
  incident_id uuid not null references incidents(id) on delete cascade,
  object_key text not null,
  original_filename text not null,
  mime text not null,
  size integer not null,
  sha256 text not null
);

-- Row Level Security: owners only (the API itself uses the database owner role).
do $$
declare t text;
begin
  foreach t in array array['incidents','evidence_items','ai_artifacts','report_exports','consent_records','custody_events','journeys','shares','witness_invites','witness_statements','witness_files']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') and exists (select 1 from pg_namespace where nspname = 'auth') then
    drop policy if exists own_incidents on incidents;
    create policy own_incidents on incidents for all to authenticated
      using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
    drop policy if exists own_evidence on evidence_items;
    create policy own_evidence on evidence_items for select to authenticated using (owner_user_id = auth.uid());
    drop policy if exists own_consent on consent_records;
    create policy own_consent on consent_records for select to authenticated using (user_id = auth.uid());
  end if;
end $$;

-- ---- Indexes and public-API lockdown (same as migrations/002_security_and_indexes.sql) ----

-- Indexes on the columns the API filters and sorts by on every page.
create index if not exists evidence_owner on evidence_items(owner_user_id);
create index if not exists evidence_incident_hash on evidence_items(incident_id, sha256);
create index if not exists artifacts_evidence on ai_artifacts(evidence_id) where evidence_id is not null;
create index if not exists artifacts_incident_type_time on ai_artifacts(incident_id, artifact_type, created_at desc);
create index if not exists custody_evidence on custody_events(evidence_id);
create index if not exists shares_incident on shares(incident_id, created_at desc);
create index if not exists invites_incident on witness_invites(incident_id, created_at desc);
create index if not exists statements_incident on witness_statements(incident_id, submitted_at);
create index if not exists witness_files_statement on witness_files(statement_id);
create index if not exists witness_files_incident on witness_files(incident_id);
create index if not exists reports_incident on report_exports(incident_id);
create index if not exists journeys_follow_up on journeys(follow_up_on) where follow_up_on is not null;
create index if not exists incidents_community on incidents(category, region_code) where share_anonymized;

-- Access control, second layer: the public Supabase keys (anon / signed-in users) get no access
-- to any table at all. Only the API (database owner role) can read or write, and it checks the owner.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon, authenticated';
    execute 'revoke all on all sequences in schema public from anon, authenticated';
    execute 'alter default privileges in schema public revoke all on tables from anon, authenticated';
  end if;
end $$;

-- ---- Demo accounts (same as migrations/003_demo_accounts.sql) ----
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
