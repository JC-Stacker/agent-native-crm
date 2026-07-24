// Agent-callable endpoint: log a note against a contact.
//
// Refuses to write when the contact name is ambiguous or only a fuzzy match
// (409) — the agent must confirm with the user first. This is the API-layer
// mirror of the "never guess on a write" rule.

import { addNote } from "@/lib/data";
import { findPersonGlobal } from "@/lib/entity-resolution";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { person_name, content } = body as { person_name?: string; content?: string };

  if (!content || !content.trim()) {
    return Response.json({ ok: false, error: "content is required" }, { status: 400 });
  }

  const r = findPersonGlobal(person_name ?? "");
  if (r.status !== "found") {
    // 404 for not_found, 409 for ambiguous — either way, no write happens.
    return Response.json({ ok: false, ...r }, { status: r.status === "not_found" ? 404 : 409 });
  }

  const note = addNote(r.match.id, content.trim(), "agent");
  return Response.json({
    ok: true,
    note,
    contact: `${r.match.first_name ?? ""} ${r.match.last_name ?? ""}`.trim(),
    company: r.match.company_name,
  });
}
