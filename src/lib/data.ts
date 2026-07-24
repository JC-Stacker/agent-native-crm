// The data layer. In production this is Supabase/Postgres (see db/schema.sql
// for the real relational schema + RLS). This public edition uses an in-memory
// store seeded with fictional B2B-SaaS data so the app runs with `npm run dev`
// and zero configuration — swap these functions for Supabase queries and the
// UI + agent API routes are unchanged.

import type { Company, Deal, DealWithDetails, Note, Person, PipelineStage } from "./types";

export const STAGES: PipelineStage[] = [
  { id: 1, key: "prospects", name: "Prospects", emoji: "🔍", sort_order: 1, is_closed: false, is_won: false },
  { id: 2, key: "warm_leads", name: "Warm Leads", emoji: "🔥", sort_order: 2, is_closed: false, is_won: false },
  { id: 3, key: "meeting_arranged", name: "Meeting Arranged", emoji: "🤝", sort_order: 3, is_closed: false, is_won: false },
  { id: 4, key: "proposal_sow", name: "Proposal & SOW", emoji: "📝", sort_order: 4, is_closed: false, is_won: false },
  { id: 5, key: "negotiation_review", name: "Negotiation", emoji: "⚖️", sort_order: 5, is_closed: false, is_won: false },
  { id: 6, key: "contract_pending", name: "Contract Pending", emoji: "✍️", sort_order: 6, is_closed: false, is_won: false },
  { id: 7, key: "closed_won", name: "Closed Won", emoji: "🎉", sort_order: 7, is_closed: true, is_won: true },
  { id: 8, key: "closed_lost", name: "Closed Lost", emoji: "❌", sort_order: 8, is_closed: true, is_won: false },
];

// --- seed (all fictional) --------------------------------------------------
function iso(daysAgo: number): string {
  // Fixed epoch so seed timestamps are deterministic across runs/SSR.
  return new Date(1_780_000_000_000 - daysAgo * 86_400_000).toISOString();
}

const companies: Company[] = [
  { id: "c1", name: "Vertex Logistics", industry: "Freight & Logistics", city: "Denver", state: "CO", website: "vertexlogistics.example", tier: "directory", created_at: iso(60) },
  { id: "c2", name: "Meridian Health", industry: "Healthcare", city: "Austin", state: "TX", website: "meridianhealth.example", tier: "directory", created_at: iso(55) },
  { id: "c3", name: "Cobalt Robotics", industry: "Manufacturing", city: "Detroit", state: "MI", website: "cobaltrobotics.example", tier: "directory", created_at: iso(40) },
  { id: "c4", name: "Harbor Financial", industry: "Financial Services", city: "Boston", state: "MA", website: "harborfinancial.example", tier: "directory", created_at: iso(30) },
  { id: "c5", name: "O'Brien Analytics", industry: "Data & Analytics", city: "Chicago", state: "IL", website: "obrienanalytics.example", tier: "directory", created_at: iso(25) },
  { id: "c6", name: "Summit Manufacturing", industry: "Manufacturing", city: "Portland", state: "OR", website: "summitmfg.example", tier: "inbound", created_at: iso(10) },
  { id: "c7", name: "Harbor Analytics", industry: "Data & Analytics", city: "Seattle", state: "WA", website: "harboranalytics.example", tier: "inbound", created_at: iso(8) },
];

const people: Person[] = [
  { id: "p1", company_id: "c1", first_name: "Jordan", last_name: "Lee", title: "VP Operations", email: "jordan.lee@vertexlogistics.example", phone: "555-0101", linkedin_url: null, lead_source: "inbound", created_at: iso(58) },
  { id: "p2", company_id: "c1", first_name: "Sam", last_name: "Ortiz", title: "Ops Analyst", email: "sam.ortiz@vertexlogistics.example", phone: null, linkedin_url: null, lead_source: "inbound", created_at: iso(50) },
  { id: "p3", company_id: "c2", first_name: "Priya", last_name: "Nair", title: "Director of Data", email: "priya.nair@meridianhealth.example", phone: "555-0102", linkedin_url: null, lead_source: "referral", created_at: iso(54) },
  { id: "p4", company_id: "c3", first_name: "Diego", last_name: "Alvarez", title: "COO", email: "diego@cobaltrobotics.example", phone: null, linkedin_url: null, lead_source: "outbound", created_at: iso(39) },
  { id: "p5", company_id: "c4", first_name: "Taylor", last_name: "Brooks", title: "Head of Analytics", email: "taylor.brooks@harborfinancial.example", phone: "555-0103", linkedin_url: null, lead_source: "event", created_at: iso(29) },
  { id: "p6", company_id: "c5", first_name: "Michael", last_name: "Torres", title: "CTO", email: "michael.torres@obrienanalytics.example", phone: null, linkedin_url: null, lead_source: "inbound", created_at: iso(24) },
];

const deals: Deal[] = [
  { id: "d1", company_id: "c1", pipeline_stage_id: 3, deal_value: 48000, target_close_date: iso(-20), created_at: iso(50), updated_at: iso(3) },
  { id: "d2", company_id: "c2", pipeline_stage_id: 4, deal_value: 90000, target_close_date: iso(-30), created_at: iso(45), updated_at: iso(2) },
  { id: "d3", company_id: "c4", pipeline_stage_id: 2, deal_value: 22000, target_close_date: iso(-45), created_at: iso(28), updated_at: iso(5) },
  { id: "d4", company_id: "c3", pipeline_stage_id: 5, deal_value: 130000, target_close_date: iso(-15), created_at: iso(38), updated_at: iso(1) },
  { id: "d5", company_id: "c5", pipeline_stage_id: 1, deal_value: null, target_close_date: null, created_at: iso(20), updated_at: iso(6) },
];

const dealContacts: { deal_id: string; person_id: string; is_primary: boolean }[] = [
  { deal_id: "d1", person_id: "p1", is_primary: true },
  { deal_id: "d1", person_id: "p2", is_primary: false },
  { deal_id: "d2", person_id: "p3", is_primary: true },
  { deal_id: "d3", person_id: "p5", is_primary: true },
  { deal_id: "d4", person_id: "p4", is_primary: true },
  { deal_id: "d5", person_id: "p6", is_primary: true },
];

const notes: Note[] = [
  { id: "n1", person_id: "p1", content: "Meeting scheduled for next Tuesday to review the analytics pilot.", source: "agent", created_at: iso(3) },
  { id: "n2", person_id: "p3", content: "Sent the proposal; Priya is reviewing with procurement.", source: "user", created_at: iso(2) },
  { id: "n3", person_id: "p4", content: "Negotiating seat count — wants a volume discount past 50 users.", source: "user", created_at: iso(1) },
];

let seq = 100;
const nextId = (p: string) => `${p}${++seq}`;

// --- reads ---
export function getStages(): PipelineStage[] {
  return STAGES;
}

export function getCompanies(): Company[] {
  return companies;
}

export function getPeople(): Person[] {
  return people;
}

export function getBoard(): DealWithDetails[] {
  return deals.map((d) => ({
    ...d,
    company: companies.find((c) => c.id === d.company_id)!,
    contacts: dealContacts
      .filter((dc) => dc.deal_id === d.id)
      .map((dc) => ({ ...people.find((p) => p.id === dc.person_id)!, is_primary: dc.is_primary })),
  }));
}

export function getPersonNotes(personId: string): Note[] {
  return notes.filter((n) => n.person_id === personId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getCompanyNotes(companyId: string): Note[] {
  const personIds = new Set(people.filter((p) => p.company_id === companyId).map((p) => p.id));
  return notes.filter((n) => personIds.has(n.person_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// --- writes (also used by the agent API routes) ---
export function moveDeal(dealId: string, stageId: number): Deal | null {
  const deal = deals.find((d) => d.id === dealId);
  if (!deal || !STAGES.some((s) => s.id === stageId)) return null;
  deal.pipeline_stage_id = stageId;
  deal.updated_at = new Date().toISOString();
  return deal;
}

export function addNote(personId: string, content: string, source: "user" | "agent"): Note | null {
  if (!people.some((p) => p.id === personId)) return null;
  const note: Note = { id: nextId("n"), person_id: personId, content, source, created_at: new Date().toISOString() };
  notes.push(note);
  return note;
}
