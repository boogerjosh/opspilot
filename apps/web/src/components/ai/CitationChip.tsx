"use client";

import { FileText } from "lucide-react";
import type { DocumentChunk } from "@/lib/types";

interface CitationChipProps {
  chunk: DocumentChunk;
  active?: boolean;
  onClick?: () => void;
}

export function CitationChip({ chunk, active, onClick }: CitationChipProps) {
  const code = chunk.chunk_id.split("-c")[0];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
        active
          ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
          : "bg-[var(--accent-subtle)] text-[var(--accent-text)] border-[var(--accent-border)] hover:border-[var(--accent-primary)]"
      }`}
      title={`${chunk.doc_title} — ${chunk.section} (score ${chunk.score})`}
    >
      <FileText className="h-3 w-3 shrink-0" />
      <span className="font-mono-code">{code}</span>
      <span className="opacity-80 truncate max-w-[130px]">{chunk.section}</span>
    </button>
  );
}
