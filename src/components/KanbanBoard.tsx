"use client";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useMemo, useState } from "react";
import type { DealWithDetails, PipelineStage } from "@/lib/types";
import { DealModal } from "@/components/DealModal";

export default function KanbanBoard({
  initialBoard,
  stages,
}: {
  initialBoard: DealWithDetails[];
  stages: PipelineStage[];
}) {
  const [board, setBoard] = useState<DealWithDetails[]>(initialBoard);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openDeal, setOpenDeal] = useState<DealWithDetails | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const activeDeal = useMemo(() => board.find((d) => d.id === activeId) ?? null, [board, activeId]);

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const overId = e.over ? String(e.over.id) : null;
    if (!overId || !overId.startsWith("stage-")) return;
    const stageId = Number(overId.replace("stage-", ""));
    const dealId = String(e.active.id);

    setBoard((prev) => prev.map((d) => (d.id === dealId ? { ...d, pipeline_stage_id: stageId } : d)));

    // Persist through the SAME agent-callable endpoint a headless agent uses.
    const stageKey = stages.find((s) => s.id === stageId)?.key;
    fetch("/api/agent/move-deal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ deal_id: dealId, stage_key: stageKey }),
    }).catch(() => {});
  }

  return (
    <>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {stages.map((stage) => (
            <Column
              key={stage.id}
              stage={stage}
              deals={board.filter((d) => d.pipeline_stage_id === stage.id)}
              onOpen={setOpenDeal}
            />
          ))}
        </div>
        <DragOverlay>{activeDeal ? <Card deal={activeDeal} dragging /> : null}</DragOverlay>
      </DndContext>
      {openDeal && <DealModal deal={openDeal} stages={stages} onClose={() => setOpenDeal(null)} />}
    </>
  );
}

function Column({
  stage,
  deals,
  onOpen,
}: {
  stage: PipelineStage;
  deals: DealWithDetails[];
  onOpen: (d: DealWithDetails) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `stage-${stage.id}` });
  const value = deals.reduce((sum, d) => sum + (d.deal_value ?? 0), 0);
  return (
    <div
      ref={setNodeRef}
      className={`flex w-[260px] shrink-0 flex-col rounded-lg border ${
        isOver ? "border-accent" : "border-edge"
      } bg-panel/60`}
    >
      <div className="flex items-center justify-between border-b border-edge px-3 py-2">
        <span className="text-sm font-medium">
          {stage.emoji} {stage.name}
        </span>
        <span className="text-xs text-muted">{deals.length}</span>
      </div>
      <div className="flex min-h-[120px] flex-col gap-2 p-2">
        {deals.map((d) => (
          <button key={d.id} onClick={() => onOpen(d)} className="text-left">
            <Card deal={d} />
          </button>
        ))}
        {deals.length === 0 && <p className="px-1 py-3 text-xs text-muted/60">No deals</p>}
        {value > 0 && <p className="mt-auto px-1 pt-1 text-[11px] text-muted">${value.toLocaleString()}</p>}
      </div>
    </div>
  );
}

function Card({ deal, dragging }: { deal: DealWithDetails; dragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: deal.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const primary = deal.contacts.find((c) => c.is_primary) ?? deal.contacts[0];
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`rounded-md border border-edge bg-ink px-3 py-2 shadow-sm ${
        dragging || isDragging ? "opacity-90 ring-1 ring-accent" : "hover:border-muted"
      }`}
    >
      <p className="text-sm font-medium">{deal.company.name}</p>
      {primary && (
        <p className="mt-0.5 text-xs text-muted">
          {primary.first_name} {primary.last_name}
          {deal.contacts.length > 1 && ` +${deal.contacts.length - 1}`}
        </p>
      )}
      {deal.deal_value != null && (
        <p className="mt-1 text-xs text-accent">${deal.deal_value.toLocaleString()}</p>
      )}
    </div>
  );
}
