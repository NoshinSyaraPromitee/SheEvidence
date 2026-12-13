-- SheEvidence migration 002: indexes for the busiest queries + lock the tables away from the public API.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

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