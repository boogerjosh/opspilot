import { FileCheck2, Layers } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { DocumentRecord } from "@/lib/types";

export function JobStatusRow({ doc }: { doc: DocumentRecord }) {
  const variant =
    doc.status === "indexed"
      ? "success"
      : doc.status === "failed"
        ? "danger"
        : "warning";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 hover:border-[var(--border-strong)] transition-colors">
      <div className="flex items-start gap-3 min-w-0">
        <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-subtle)] text-[var(--accent-primary)] shrink-0">
          <FileCheck2 className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono-code text-xs font-semibold text-[var(--accent-text)]">
              {doc.code}
            </span>
            <span className="text-sm font-medium text-[var(--text-primary)] truncate">
              {doc.title}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] tabular-nums">
            <span>{doc.category}</span>
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3 w-3" /> {doc.chunk_count} chunks
            </span>
            <span>{doc.word_count} words</span>
            <span>Source: {doc.source}</span>
          </div>
        </div>
      </div>

      <Badge variant={variant}>{doc.status}</Badge>
    </div>
  );
}
