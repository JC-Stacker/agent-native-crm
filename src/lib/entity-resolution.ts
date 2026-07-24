// Deterministic entity resolution — "find the company/contact the user meant."
//
// This is the algorithm every agent tool relies on before doing a write, ported
// from the production Supabase version to run over the in-memory store. Three
// tiers, cheapest first:
//
//   1. Exact substring — fast, precise, the common case.
//   2. Punctuation-normalized substring — strips apostrophes/periods/commas/
//      dashes so "OBrien" matches "O'Brien Analytics". Real bug this fixed: a
//      spoken "Whites" never matched "White's ..." because the apostrophe
//      blocked the substring, so it fell through to fuzzy and got flagged
//      ambiguous for what is really just a punctuation difference. Still an
//      EXACT tier — a single hit is returned directly as `found`.
//   3. Trigram fuzzy (Dice coefficient) — catches typos, word-order, and
//      singular/plural ("Vertx Logistcs" → "Vertex Logistics", "Mike Torres" →
//      "Michael Torres").
//
// Hard rule: a fuzzy match is NEVER auto-selected, even when there is exactly
// one. It always comes back `ambiguous` for the caller to confirm — a fuzzy
// guess is exactly the kind of guess that must never drive a write.

import { getCompanies, getPeople } from "./data";
import type { Company, Person } from "./types";

const FUZZY_THRESHOLD = 0.3;

export type CompanyMatch = { id: string; name: string };
export type PersonMatch = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  company_id: string;
  company_name: string;
};

export type LookupResult<T> =
  | { status: "found"; match: T }
  | { status: "ambiguous"; candidates: string[]; message: string }
  | { status: "not_found"; message: string };

function normalizeForMatch(s: string): string {
  return s.toLowerCase().replace(/['’.,\-]/g, "");
}

function trigrams(s: string): Set<string> {
  const norm = ` ${normalizeForMatch(s).replace(/\s+/g, " ")} `;
  const grams = new Set<string>();
  for (let i = 0; i < norm.length - 2; i++) grams.add(norm.slice(i, i + 3));
  return grams;
}

// Dice coefficient over trigram sets — a local stand-in for pg_trgm's
// word_similarity(), in [0, 1].
export function similarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const g of ta) if (tb.has(g)) inter++;
  return (2 * inter) / (ta.size + tb.size);
}

export function findCompany(query: string): LookupResult<CompanyMatch> {
  const companies = getCompanies();
  const q = query.toLowerCase();

  // Tier 1 — exact substring.
  const exact = companies.filter((c) => c.name.toLowerCase().includes(q));
  if (exact.length === 1) return { status: "found", match: pickCompany(exact[0]) };
  if (exact.length > 1) return ambiguous(exact.map((c) => c.name), query);

  // Tier 2 — punctuation-normalized substring (still exact-confidence).
  const needle = normalizeForMatch(query);
  if (needle.length > 0) {
    const norm = companies.filter((c) => normalizeForMatch(c.name).includes(needle));
    if (norm.length === 1) return { status: "found", match: pickCompany(norm[0]) };
    if (norm.length > 1) return ambiguous(norm.map((c) => c.name), query);
  }

  // Tier 3 — trigram fuzzy. Never auto-selected.
  const fuzzy = companies
    .map((c) => ({ c, score: similarity(query, c.name) }))
    .filter((x) => x.score >= FUZZY_THRESHOLD)
    .sort((a, b) => b.score - a.score);
  if (fuzzy.length === 0) {
    return { status: "not_found", message: `No company matching "${query}". Ask for the exact name or a contact.` };
  }
  return fuzzySuggestion(fuzzy.map((x) => x.c.name), query);
}

export function findPersonGlobal(query: string): LookupResult<PersonMatch> {
  const people = getPeople();
  const companies = getCompanies();
  const q = query.toLowerCase();
  const fullName = (p: Person) => `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim();
  const companyName = (p: Person) => companies.find((c) => c.id === p.company_id)?.name ?? "(unknown company)";

  const exact = people.filter((p) => fullName(p).toLowerCase().includes(q));
  if (exact.length === 1) return { status: "found", match: pickPerson(exact[0], companyName(exact[0])) };
  if (exact.length > 1) {
    return ambiguous(exact.map((p) => `${fullName(p)} (${companyName(p)})`), query, "contacts");
  }

  const fuzzy = people
    .map((p) => ({ p, score: similarity(query, fullName(p)) }))
    .filter((x) => x.score >= FUZZY_THRESHOLD)
    .sort((a, b) => b.score - a.score);
  if (fuzzy.length === 0) {
    return { status: "not_found", message: `No contact named "${query}" found anywhere in the CRM.` };
  }
  return fuzzySuggestion(fuzzy.map((x) => `${fullName(x.p)} (${companyName(x.p)})`), query, "contact");
}

export type CompanyResolution =
  | { status: "found"; company: CompanyMatch; resolvedPerson?: PersonMatch }
  | { status: "ambiguous"; candidates: string[]; message: string }
  | { status: "not_found"; message: string };

// What every write tool actually calls. company_name wins when both are given;
// with only a person name, it derives the company from whoever it finds.
export function resolveCompany(input: { company_name?: string; person_name?: string }): CompanyResolution {
  if (input.company_name) {
    const r = findCompany(input.company_name);
    return r.status === "found" ? { status: "found", company: r.match } : r;
  }
  if (input.person_name) {
    const r = findPersonGlobal(input.person_name);
    if (r.status !== "found") return r;
    return {
      status: "found",
      company: { id: r.match.company_id, name: r.match.company_name },
      resolvedPerson: r.match,
    };
  }
  return { status: "not_found", message: "Need at least a company name or a contact name." };
}

// --- helpers ---
function pickCompany(c: Company): CompanyMatch {
  return { id: c.id, name: c.name };
}
function pickPerson(p: Person, company_name: string): PersonMatch {
  return { id: p.id, first_name: p.first_name, last_name: p.last_name, company_id: p.company_id, company_name };
}
function ambiguous(candidates: string[], query: string, noun = "companies"): { status: "ambiguous"; candidates: string[]; message: string } {
  return { status: "ambiguous", candidates, message: `Multiple ${noun} match "${query}" — ask the user which one they mean.` };
}
function fuzzySuggestion(candidates: string[], query: string, noun = "company"): { status: "ambiguous"; candidates: string[]; message: string } {
  return {
    status: "ambiguous",
    candidates,
    message:
      `No exact match for "${query}", but these are close: ${candidates.join(", ")}. This is a fuzzy ` +
      `suggestion, not a confirmed ${noun} — ask the user to confirm before doing anything else.`,
  };
}
