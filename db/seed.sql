-- Fictional seed data for the Agent-Native CRM. Run after schema.sql.
-- Mirrors src/lib/data.ts so the SQL and in-memory versions match.

insert into companies (name, industry, city, state, website, tier) values
  ('Vertex Logistics',    'Freight & Logistics', 'Denver',   'CO', 'vertexlogistics.example', 'directory'),
  ('Meridian Health',     'Healthcare',          'Austin',   'TX', 'meridianhealth.example',  'directory'),
  ('Cobalt Robotics',     'Manufacturing',       'Detroit',  'MI', 'cobaltrobotics.example',  'directory'),
  ('Harbor Financial',    'Financial Services',  'Boston',   'MA', 'harborfinancial.example', 'directory'),
  ('O''Brien Analytics',  'Data & Analytics',    'Chicago',  'IL', 'obrienanalytics.example', 'directory'),
  ('Harbor Analytics',    'Data & Analytics',    'Seattle',  'WA', 'harboranalytics.example', 'inbound');

insert into people (company_id, first_name, last_name, title, email, lead_source)
select id, v.first_name, v.last_name, v.title, v.email, v.lead_source
from companies c
join (values
  ('Vertex Logistics',   'Jordan',  'Lee',     'VP Operations',     'jordan.lee@vertexlogistics.example', 'inbound'),
  ('Vertex Logistics',   'Sam',     'Ortiz',   'Ops Analyst',       'sam.ortiz@vertexlogistics.example',  'inbound'),
  ('Meridian Health',    'Priya',   'Nair',    'Director of Data',  'priya.nair@meridianhealth.example',  'referral'),
  ('Cobalt Robotics',    'Diego',   'Alvarez', 'COO',               'diego@cobaltrobotics.example',       'outbound'),
  ('Harbor Financial',   'Taylor',  'Brooks',  'Head of Analytics', 'taylor.brooks@harborfinancial.example', 'event'),
  ('O''Brien Analytics', 'Michael', 'Torres',  'CTO',               'michael.torres@obrienanalytics.example', 'inbound')
) as v(company, first_name, last_name, title, email, lead_source)
  on v.company = c.name;

-- A few deals across stages.
insert into deals (company_id, pipeline_stage_id, deal_value)
select c.id, s.id, v.value
from (values
  ('Vertex Logistics', 'meeting_arranged',   48000),
  ('Meridian Health',  'proposal_sow',       90000),
  ('Harbor Financial', 'warm_leads',         22000),
  ('Cobalt Robotics',  'negotiation_review', 130000)
) as v(company, stage_key, value)
join companies c on c.name = v.company
join pipeline_stages s on s.key = v.stage_key;
