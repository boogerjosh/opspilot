"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { TraceSpan } from "@/lib/types";

export function ToolTraceCard({ span }: { span: TraceSpan }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex items-center gap-2 min-w-0">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          )}
          <Terminal className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" />
          <span className="font-mono-code text-xs font-medium text-[var(--text-primary)] truncate">
            {span.tool_name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-code text-[11px] text-[var(--text-muted)] tabular-nums">
            {span.duration_ms}ms
          </span>
          <Badge variant={span.status === "success" ? "success" : "danger"}>
            <CheckCircle2 className="h-3 w-3" />
            {span.status}
          </Badge>
        </div>
      </button>

      <div className="px-3 pb-2 text-xs text-[var(--text-secondary)]">
        {span.output_summary}
      </div>

      {expanded && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 space-y-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Input
            </div>
            <pre className="font-mono-code text-[11px] text-[var(--text-secondary)] overflow-x-auto whitespace-pre-wrap">
              {JSON.stringify(span.input, null, 2)}
            </pre>
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Output Payload
            </div>
            <pre className="font-mono-code text-[11px] text-[var(--text-secondary)] overflow-x-auto whitespace-pre-wrap">
              {JSON.stringify(span.output_payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
