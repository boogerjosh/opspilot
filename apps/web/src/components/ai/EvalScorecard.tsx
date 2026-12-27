import { Activity, CheckCircle2, Clock, Target } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import type { EvalSummary } from "@/lib/types";

export function EvalScorecard({ summary }: { summary: EvalSummary }) {
  const passPct = Math.round(summary.pass_rate * 100);
  const citationPct = Math.round(summary.citation_accuracy * 100);
  const toolPct = Math.round(summary.tool_accuracy * 100);
  const gatePassed = summary.pass_rate >= 0.9;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <Card>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Eval Pass Rate</span>
            <Badge variant={gatePassed ? "success" : "danger"}>
              {gatePassed ? "Gate >= 90%" : "Below Gate"}
            </Badge>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {passPct}%
            </span>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {summary.passed}/{summary.total} cases
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
              style={{ width: `${passPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Citation Precision</span>
            <Target className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {citationPct}%
          </div>
          <p className="text-xs text-[var(--text-muted)]">Zero fabricated SOP citations</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">MCP Tool Accuracy</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--status-success)]" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {toolPct}%
          </div>
          <p className="text-xs text-[var(--text-muted)]">Correct tool &amp; schema routing</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">p95 Latency</span>
            <Clock className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {summary.p95_latency_ms}ms
            </span>
            <Activity className="h-3.5 w-3.5 text-[var(--status-success)]" />
          </div>
          <p className="text-xs text-[var(--text-muted)]">Budget: &lt; 2,500ms (SOP-04)</p>
        </CardContent>
      </Card>
    </div>
  );
}
