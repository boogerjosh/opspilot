"use client";

import { Check, ShieldAlert, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { UserRole, WorkflowProposal } from "@/lib/types";

interface ApprovalActionCardProps {
  workflow: WorkflowProposal;
  role: UserRole;
  loading?: boolean;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
}

export function ApprovalActionCard({
  workflow,
  role,
  loading,
  onApprove,
  onReject,
}: ApprovalActionCardProps) {
  const canApprove = role === "admin";
  const statusVariant =
    workflow.status === "completed"
      ? "success"
      : workflow.status === "rejected"
        ? "danger"
        : "warning";

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)] space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
            <h4 className="text-sm font-semibold text-[var(--text-primary)]">
              {workflow.title}
            </h4>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{workflow.summary}</p>
        </div>
        <Badge variant={statusVariant}>{workflow.status.replace("_", " ")}</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 text-xs">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            Target System
          </span>
          <span className="font-medium text-[var(--text-primary)]">{workflow.target_system}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            Idempotency Key
          </span>
          <span className="font-mono-code text-[var(--accent-text)]">{workflow.idempotency_key}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            Dispatch Attempts
          </span>
          <span className="font-mono-code tabular-nums text-[var(--text-primary)]">
            {workflow.attempts} {workflow.approved_by ? `· ${workflow.approved_by}` : ""}
          </span>
        </div>
      </div>

      {workflow.status === "pending_approval" && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[var(--text-muted)]">
            {canApprove
              ? "Human-in-the-loop gate (SOP-02 §2.3): explicit Admin approval required."
              : `Role '${role}' cannot approve mutations. Switch to Admin in top bar.`}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!canApprove || loading}
              onClick={() => onReject?.(workflow.id)}
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!canApprove || loading}
              onClick={() => onApprove?.(workflow.id)}
            >
              <Check className="h-3.5 w-3.5" />
              Approve &amp; Dispatch
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
