"use client";

import { useState } from "react";
import type { DealWithDetails, PipelineStage } from "@/lib/types";

export function DealModal({
  deal,
  stages,
  onClose,
}: {
  deal: DealWithDetails;
  stages: PipelineStage[];
  onClose: () => void;
}) {
  const stage = stages.find((s) => s.id === deal.pipeline_stage_id);
  const primary = deal.contacts.find((c) => c.is_primary) ?? deal.contacts[0];
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submitNote() {
    if (!note.trim() || !primary) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/agent/add-note", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          person_name: `${primary.first_name ?? ""} ${primary.last_name ?? ""}`.trim(),
          content: note,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus(`✓ Logged note for ${data.contact} (${data.company})`);
        setNote("");
      } else {
        setStatus(`✗ ${data.message ?? data.error ?? "could not log note"}`);
      }
    } catch {
      setStatus("✗ network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-edge bg-panel p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{deal.company.name}</h2>
            <p className="text-xs text-muted">
              {deal.company.industry} · {deal.company.city}, {deal.company.state}
            </p>
          </div>
          <button onClick={onClose} className="text-muted hover:text-white" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="mt-4 flex gap-4 text-sm">
          <span className="rounded-md border border-edge px-2 py-1">
            {stage?.emoji} {stage?.name}
          </span>
          {deal.deal_value != null && (
            <span className="rounded-md border border-edge px-2 py-1 text-accent">
              ${deal.deal_value.toLocaleString()}
            </span>
          )}
        </div>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Contacts</h3>
        <ul className="mt-2 space-y-1.5">
          {deal.contacts.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-md border border-edge px-3 py-2 text-sm">
              <span>
                {c.first_name} {c.last_name}
                {c.is_primary && <span className="ml-2 rounded bg-accent/20 px-1.5 py-0.5 text-[10px] text-accent">primary</span>}
              </span>
              <span className="text-xs text-muted">{c.title}</span>
            </li>
          ))}
        </ul>

        <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Log a note</h3>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder={`Note for ${primary?.first_name ?? "the primary contact"}…`}
          className="mt-2 w-full rounded-md border border-edge bg-ink px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-xs text-muted">{status}</span>
          <button
            onClick={submitNote}
            disabled={saving || !note.trim()}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-ink disabled:opacity-40"
          >
            {saving ? "Saving…" : "Log note"}
          </button>
        </div>
      </div>
    </div>
  );
}
