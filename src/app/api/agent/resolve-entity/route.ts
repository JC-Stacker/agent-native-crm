// Agent-callable endpoint: "who/what does this name refer to?"
//
// This is the agent-native part of the CRM — the same headless agent platform
// that drives the app calls these routes to read and write, going through the
// exact same deterministic entity resolution the UI uses. Crucially, the write
// routes REFUSE to act on an ambiguous or fuzzy match (HTTP 409) rather than
// guessing — the API is a safety boundary, not just a data pipe.

import { findCompany, findPersonGlobal, resolveCompany } from "@/lib/entity-resolution";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { name, company_name, person_name } = body as {
    name?: string;
    company_name?: string;
    person_name?: string;
  };

  if (name) {
    return Response.json({
      query: name,
      company: findCompany(name),
      person: findPersonGlobal(name),
    });
  }

  return Response.json(resolveCompany({ company_name, person_name }));
}
