import Link from "next/link";
import { LayoutGrid, Users } from "lucide-react";

export function Nav() {
  return (
    <nav className="flex items-center gap-6 border-b border-edge bg-panel px-6 py-3">
      <span className="font-semibold tracking-tight">Agent-Native CRM</span>
      <div className="flex items-center gap-4 text-sm text-muted">
        <Link href="/board" className="flex items-center gap-1.5 hover:text-white">
          <LayoutGrid size={15} /> Pipeline
        </Link>
        <Link href="/directory" className="flex items-center gap-1.5 hover:text-white">
          <Users size={15} /> Directory
        </Link>
      </div>
      <span className="ml-auto text-xs text-muted">public edition · fictional data</span>
    </nav>
  );
}
