import KanbanBoard from "@/components/KanbanBoard";
import { getBoard, getStages } from "@/lib/data";

export default function BoardPage() {
  const stages = getStages();
  const board = getBoard();
  const totalOpen = board.filter((d) => !stages.find((s) => s.id === d.pipeline_stage_id)?.is_closed);
  const pipelineValue = totalOpen.reduce((sum, d) => sum + (d.deal_value ?? 0), 0);

  return (
    <div>
      <div className="mb-5 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Pipeline</h1>
        <p className="text-sm text-muted">
          {totalOpen.length} open deals · ${pipelineValue.toLocaleString()} in open pipeline
        </p>
      </div>
      <KanbanBoard initialBoard={board} stages={stages} />
    </div>
  );
}
