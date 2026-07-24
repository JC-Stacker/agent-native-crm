// Agent-callable endpoint: move a deal to a new pipeline stage.
//
// Accepts either an explicit deal_id or a company_name (resolved through the
// same fuzzy-safe resolver). Refuses on an ambiguous company (409) or an
// unknown stage (400).

import { getBoard, moveDeal, STAGES } from "@/lib/data";
import { findCompany } from "@/lib/entity-resolution";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { company_name, deal_id, stage_key } = body as {
    company_name?: string;
    deal_id?: string;
    stage_key?: string;
  };

  const stage = STAGES.find((s) => s.key === stage_key);
  if (!stage) {
    return Response.json(
      { ok: false, error: `unknown stage '${stage_key}'. Valid: ${STAGES.map((s) => s.key).join(", ")}` },
      { status: 400 }
    );
  }

  let targetDealId = deal_id;
  if (!targetDealId && company_name) {
    const r = findCompany(company_name);
    if (r.status !== "found") {
      return Response.json({ ok: false, ...r }, { status: r.status === "not_found" ? 404 : 409 });
    }
    const deal = getBoard().find((d) => d.company_id === r.match.id);
    if (!deal) return Response.json({ ok: false, error: `no deal on the board for ${r.match.name}` }, { status: 404 });
    targetDealId = deal.id;
  }

  if (!targetDealId) {
    return Response.json({ ok: false, error: "need a deal_id or a company_name" }, { status: 400 });
  }

  const moved = moveDeal(targetDealId, stage.id);
  if (!moved) return Response.json({ ok: false, error: "deal not found" }, { status: 404 });
  return Response.json({ ok: true, deal_id: moved.id, stage: stage.name });
}
