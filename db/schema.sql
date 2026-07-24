-- Agent-Native CRM — relational schema, RLS, triggers, and fuzzy-search RPCs.
--
-- This is the production data model (Postgres / Supabase). The public demo runs
-- on an in-memory store (src/lib/data.ts) so it needs no database, but this file
-- is the real schema that store mirrors — deny-by-default RLS, an append-only
-- audit trail, trigger-maintained stage history, and the pg_trgm fuzzy-match
-- functions that back deterministic entity resolution in production.
--
-- Safe to run top-to-bottom on a fresh Supabase project. All seed data is
-- fictional (see db/seed.sql).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;   -- trigram similarity for fuzzy name matching

-- ============================================================
-- pipeline_stages — ordered Kanban columns (editable without a deploy)
-- ============================================================
create table if not exists pipeline_stages (
  id          smallint primary key generated always as identity,
  key         text not null unique,
  name        text not null,
  emoji       text,
  sort_order  int not null unique,
  is_closed   boolean not null default false,
  is_won      boolean not null default false
);

insert into pipeline_stages (key, name, emoji, sort_order, is_closed, is_won) values
  ('prospects',          'Prospects',           '🔍', 1, false, false),
  ('warm_leads',         'Warm Leads',          '🔥', 2, false, false),
  ('meeting_arranged',   'Meeting Arranged',    '🤝', 3, false, false),
  ('proposal_sow',       'Proposal & SOW',      '📝', 4, false, false),
  ('negotiation_review', 'Negotiation',         '⚖️', 5, false, false),
  ('contract_pending',   'Contract Pending',    '✍️', 6, false, false),
  ('closed_won',         'Closed Won',          '🎉', 7, true,  true),
  ('closed_lost',        'Closed Lost',         '❌', 8, true,  false)
on conflict (key) do nothing;

-- ============================================================
-- companies — an account. 'inbound' = raw backlog; 'directory' = actively worked.
-- ============================================================
create table if not exists companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  industry    text,
  city        text,
  state       text,
  website     text,
  tier        text not null default 'directory' check (tier in ('inbound', 'directory')),
  created_at  timestamptz not null default now()
);
create index if not exists companies_name_trgm_idx on companies using gin (name gin_trgm_ops);

-- ============================================================
-- people — contacts. A person is just a contact until a deal is created.
-- ============================================================
create table if not exists people (
  id           uuid primary key default gen_random_uuid(),
  company_id   uuid not null references companies(id) on delete cascade,
  first_name   text,
  last_name    text,
  title        text,
  email        text,
  phone        text,
  linkedin_url text,
  lead_source  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists people_company_id_idx on people (company_id);
create index if not exists people_name_trgm_idx on people using gin ((coalesce(first_name,'') || ' ' || coalesce(last_name,'')) gin_trgm_ops);

-- ============================================================
-- deals — what lives on the Board. Tied to a company (not a person), so several
-- contacts consolidate onto one card.
-- ============================================================
create table if not exists deals (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references companies(id) on delete cascade,
  pipeline_stage_id smallint not null references pipeline_stages(id) default 1,
  deal_value        numeric,
  target_close_date date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists deals_stage_idx on deals (pipeline_stage_id);

create table if not exists deal_contacts (
  id         uuid primary key default gen_random_uuid(),
  deal_id    uuid not null references deals(id) on delete cascade,
  person_id  uuid not null references people(id) on delete cascade,
  is_primary boolean not null default false,
  unique (deal_id, person_id)
);

-- ============================================================
-- notes — attached to a person. `source` distinguishes app writes from the
-- headless agent's writes.
-- ============================================================
create table if not exists notes (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references people(id) on delete cascade,
  content     text not null,
  source      text not null default 'user' check (source in ('user', 'agent')),
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now()
);
create index if not exists notes_person_id_idx on notes (person_id, created_at desc);

-- ============================================================
-- deal_stage_log — append-only stage history, written ONLY by a trigger, so it
-- can't be fabricated by a direct insert. left_at IS NULL == currently here.
-- ============================================================
create table if not exists deal_stage_log (
  id         uuid primary key default gen_random_uuid(),
  deal_id    uuid not null references deals(id) on delete cascade,
  stage_id   smallint not null references pipeline_stages(id),
  entered_at timestamptz not null default now(),
  left_at    timestamptz
);

-- ============================================================
-- agent_action_log — universal append-only audit of every agent write, across
-- domains. service_role-written only (the app never inserts here directly).
-- ============================================================
create table if not exists agent_action_log (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  domain      text not null,
  action_type text not null,
  entity_type text,
  entity_id   text,
  summary     text not null,
  success     boolean not null default true,
  error       text
);

-- ============================================================
-- Triggers
-- ============================================================
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists people_set_updated_at on people;
create trigger people_set_updated_at before update on people
  for each row execute function set_updated_at();

drop trigger if exists deals_set_updated_at on deals;
create trigger deals_set_updated_at before update on deals
  for each row execute function set_updated_at();

-- Maintain deal_stage_log automatically on any stage change — so history is
-- accurate even if a change comes from a script, an automation, or a direct
-- DB edit, not just the app UI.
create or replace function log_stage_change() returns trigger language plpgsql as $$
begin
  if new.pipeline_stage_id is distinct from old.pipeline_stage_id then
    update deal_stage_log set left_at = now()
      where deal_id = new.id and left_at is null;
    insert into deal_stage_log (deal_id, stage_id) values (new.id, new.pipeline_stage_id);
  end if;
  return new;
end; $$;

drop trigger if exists deals_log_stage_change on deals;
create trigger deals_log_stage_change after update on deals
  for each row execute function log_stage_change();

-- ============================================================
-- Fuzzy search RPCs — the production backing for deterministic entity
-- resolution (the local trigram version lives in src/lib/entity-resolution.ts).
-- word_similarity scores the best-matching extent of the query's trigrams
-- inside each stored name, so "Vertx Logistcs" still finds "Vertex
-- Logistics". Callers NEVER auto-select a fuzzy hit — always confirm first.
-- ============================================================
create or replace function search_companies_fuzzy(search_query text, similarity_threshold real default 0.3)
returns table (id uuid, name text) language sql stable as $$
  select c.id, c.name from companies c
  where word_similarity(search_query, c.name) >= similarity_threshold
  order by word_similarity(search_query, c.name) desc limit 5;
$$;

create or replace function search_people_fuzzy(search_query text, similarity_threshold real default 0.3)
returns table (id uuid, first_name text, last_name text, company_id uuid, company_name text) language sql stable as $$
  select p.id, p.first_name, p.last_name, p.company_id, c.name as company_name
  from people p join companies c on c.id = p.company_id
  where word_similarity(search_query, coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')) >= similarity_threshold
  order by word_similarity(search_query, coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')) desc limit 5;
$$;

-- ============================================================
-- Row Level Security — deny by default, open deliberately. No policy for the
-- anon role means unauthenticated requests get nothing, on every table.
-- ============================================================
alter table pipeline_stages enable row level security;
alter table companies       enable row level security;
alter table people          enable row level security;
alter table deals           enable row level security;
alter table deal_contacts   enable row level security;
alter table notes           enable row level security;
alter table deal_stage_log  enable row level security;
alter table agent_action_log enable row level security;

-- Reference data: authenticated read only (stage edits are a schema action).
create policy "stages_read" on pipeline_stages for select to authenticated using (true);

-- Core CRM tables: authenticated full CRUD (today that's one team; narrow here
-- when roles are added).
create policy "companies_all" on companies for all to authenticated using (true) with check (true);
create policy "people_all"    on people    for all to authenticated using (true) with check (true);
create policy "deals_all"     on deals     for all to authenticated using (true) with check (true);
create policy "deal_contacts_all" on deal_contacts for all to authenticated using (true) with check (true);
create policy "notes_all"     on notes     for all to authenticated using (true) with check (true);

-- Append-only logs: authenticated read; the stage log is trigger-written only,
-- and the agent action log is service_role-written only — so neither gets an
-- INSERT policy for authenticated users.
create policy "stage_log_read"  on deal_stage_log   for select to authenticated using (true);
create policy "action_log_read" on agent_action_log for select to authenticated using (true);
