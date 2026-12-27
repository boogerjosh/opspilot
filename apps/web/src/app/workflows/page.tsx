"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApprovalActionCard } from "@/components/ai/ApprovalActionCard";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWorkspaceStore } from "@/lib/store";
import type { WorkflowProposal } from "@/lib/types";

export default function WorkflowsPage() {
  const queryClient = useQueryClient();
  const role = useWorkspaceStore((s) => s.role);

  const { data: workflows, isLoading } = useQuery<WorkflowProposal[]>({
    queryKey: ["workflows"],
    queryFn: async () => {
      const res = await fetch("/api/workflows");
      return res.json();
    },
  });

  const mutateAction = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "approve" | "reject" }) => {
      const res = await fetch(`/api/workflows/${id}/${action}`, { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      return (await res.json()) as WorkflowProposal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
  });

  const pendingCount = workflows?.filter((w) => w.status === "pending_approval").length ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Action Approvals Queue</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            AI drafts IT access, expense, and onboarding requests here—an Admin must click Approve before anything runs.
          </p>
        </div>
        <Badge variant={pendingCount > 0 ? "warning" : "success"}>
          {pendingCount} Pending Approval
        </Badge>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-3">
          {workflows?.map((wf) => (
            <ApprovalActionCard
              key={wf.id}
              workflow={wf}
              role={role}
              loading={mutateAction.isPending}
              onApprove={(id) => mutateAction.mutate({ id, action: "approve" })}
              onReject={(id) => mutateAction.mutate({ id, action: "reject" })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
