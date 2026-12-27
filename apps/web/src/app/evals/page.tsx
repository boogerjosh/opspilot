"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { EvalScorecard } from "@/components/ai/EvalScorecard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { EvalSummary } from "@/lib/types";

export default function EvalsPage() {
  const queryClient = useQueryClient();

  const { data: summary, isLoading } = useQuery<EvalSummary>({
    queryKey: ["evals"],
    queryFn: async () => {
      const res = await fetch("/api/evals");
      return res.json();
    },
  });

  const runMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/evals", { method: "POST" });
      return (await res.json()) as EvalSummary;
    },
    onSuccess: (next) => {
      queryClient.setQueryData(["evals"], next);
    },
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Quality Tests &amp; Telemetry</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Automated 12-case test suite proving the AI cites real handbook sections, picks the right tools, and refuses to hallucinate.
          </p>
        </div>
        <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending}>
          <Play className="h-3.5 w-3.5" />
          {runMutation.isPending ? "Running Suite..." : "Run Eval Suite"}
        </Button>
      </div>

      {isLoading || !summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        <>
          <EvalScorecard summary={summary} />

          <Card>
            <CardHeader>
              <CardTitle>Golden Dataset Breakdown ({summary.passed}/{summary.total})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Case</th>
                    <th className="px-4 py-2.5">Query</th>
                    <th className="px-4 py-2.5">Expected Doc</th>
                    <th className="px-4 py-2.5">Expected Tool</th>
                    <th className="px-4 py-2.5">Latency</th>
                    <th className="px-4 py-2.5">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {summary.results.map((row) => (
                    <tr key={row.case_id} className="hover:bg-[var(--bg-elevated)]/60">
                      <td className="px-4 py-2.5 font-mono-code font-medium">{row.case_id}</td>
                      <td className="px-4 py-2.5 text-[var(--text-primary)] max-w-md">{row.query}</td>
                      <td className="px-4 py-2.5 font-mono-code text-[var(--accent-text)]">
                        {row.expected_doc_code ?? "REFUSAL"}
                      </td>
                      <td className="px-4 py-2.5 font-mono-code text-[var(--text-secondary)]">
                        {row.expected_tool}
                      </td>
                      <td className="px-4 py-2.5 font-mono-code tabular-nums text-[var(--text-muted)]">
                        {row.latency_ms}ms
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={row.passed ? "success" : "danger"}>
                          {row.passed ? "PASS" : "FAIL"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
