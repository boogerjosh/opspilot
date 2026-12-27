"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UploadCloud } from "lucide-react";
import { JobStatusRow } from "@/components/ai/JobStatusRow";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWorkspaceStore } from "@/lib/store";
import type { DocumentRecord } from "@/lib/types";

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const role = useWorkspaceStore((s) => s.role);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Compliance");
  const [content, setContent] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: documents, isLoading } = useQuery<DocumentRecord[]>({
    queryKey: ["documents"],
    queryFn: async () => {
      const res = await fetch("/api/documents");
      return res.json();
    },
  });

  const ingest = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, content }),
      });
      if (!res.ok) throw new Error("Document ingestion failed");
      return (await res.json()) as DocumentRecord;
    },
    onSuccess: (doc) => {
      setTitle("");
      setContent("");
      setFeedback(`Indexed ${doc.code} (${doc.chunk_count} chunks) — ready for Copilot RAG queries.`);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });

  const canIngest = role === "admin" || role === "analyst";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Company Knowledge Base</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Upload company handbooks, PTO/expense policies, or IT guides so the AI gives grounded, cited answers.
          </p>
        </div>
        <Badge variant="indigo">{documents?.length ?? 0} Indexed Docs</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UploadCloud className="h-4 w-4 text-[var(--accent-primary)]" />
            Upload New Policy or Handbook Doc
          </CardTitle>
          <CardDescription>
            Splits paragraphs into citable sections and indexes embeddings immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!canIngest) return;
              ingest.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="doc-title" className="text-xs font-medium text-[var(--text-secondary)]">
                  Document Title
                </label>
                <Input
                  id="doc-title"
                  placeholder="e.g., Conference & Learning Budget Policy"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="doc-category" className="text-xs font-medium text-[var(--text-secondary)]">
                  Category
                </label>
                <Input
                  id="doc-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-content" className="text-xs font-medium text-[var(--text-secondary)]">
                Policy Content (separate sections with blank lines)
              </label>
              <Textarea
                id="doc-content"
                rows={4}
                placeholder="Section 5.1 Learning Budget: Every employee receives $1,000 per year for courses or conferences..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-muted)]">
                {canIngest
                  ? feedback || "Indexed documents become immediately citable in Copilot."
                  : "Viewer role is read-only. Switch to Analyst or Admin in the top bar."}
              </span>
              <Button type="submit" disabled={!canIngest || ingest.isPending || content.trim().length < 20}>
                <Plus className="h-4 w-4" />
                {ingest.isPending ? "Indexing..." : "Ingest & Index"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Indexed Corpus
        </h2>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          documents?.map((doc) => <JobStatusRow key={doc.id} doc={doc} />)
        )}
      </div>
    </div>
  );
}
