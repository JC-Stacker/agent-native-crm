// Domain model for the CRM. A deal lives on the Board and is tied to a
// *company* (not a person), which is what lets several contacts consolidate
// onto one card instead of one card per person.

export type PipelineStage = {
  id: number;
  key: string;
  name: string;
  emoji: string | null;
  sort_order: number;
  is_closed: boolean;
  is_won: boolean;
};

export type CompanyTier = "inbound" | "directory";

export type Company = {
  id: string;
  name: string;
  industry: string | null;
  city: string | null;
  state: string | null;
  website: string | null;
  tier: CompanyTier;
  created_at: string;
};

export type Person = {
  id: string;
  company_id: string;
  first_name: string | null;
  last_name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  lead_source: string | null;
  created_at: string;
};

export type PersonWithCompany = Person & { company: Company };

export type NoteSource = "user" | "agent";

export type Note = {
  id: string;
  person_id: string;
  content: string;
  source: NoteSource;
  created_at: string;
};

export type Deal = {
  id: string;
  company_id: string;
  pipeline_stage_id: number;
  deal_value: number | null;
  target_close_date: string | null;
  created_at: string;
  updated_at: string;
};

// A deal joined with its company and every contact attached to it —
// exactly what one Board card renders.
export type DealWithDetails = Deal & {
  company: Company;
  contacts: (Person & { is_primary: boolean })[];
};

// Append-only audit log for every write the headless agent makes — the same
// shape the Python Agent OS platform writes through the agent API routes.
export type AgentActionLog = {
  id: string;
  created_at: string;
  domain: string;
  action_type: string;
  entity_type: string | null;
  entity_id: string | null;
  summary: string;
  success: boolean;
  error: string | null;
};
