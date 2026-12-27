import crypto from "node:crypto";
import { OPS_METRICS, SOP_CHUNKS, type SopDocument } from "./data.js";

export interface WorkflowActionDraft {
  id: string;
  idempotencyKey: string;
  actionType: "compliance_escalation" | "it_provisioning" | "onboarding_handoff";
  targetSystem: string;
  summary: string;
  status: "pending_approval";
  createdAt: string;
}

const pendingActions: WorkflowActionDraft[] = [];

export function searchDocuments(query: string, topK = 3): Array<SopDocument & { score: number }> {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);

  if (terms.length === 0) return [];

  return SOP_CHUNKS.map((chunk) => {
    const haystack = `${chunk.code} ${chunk.title} ${chunk.category} ${chunk.section} ${chunk.text}`.toLowerCase();
    const hits = terms.filter((t) => haystack.includes(t)).length;
    const score = Number((hits / terms.length).toFixed(3));
    return { ...chunk, score };
  })
    .filter((item) => item.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function queryOpsMetrics(metric?: string): Record<string, number | string> {
  if (!metric) return OPS_METRICS;
  const key = Object.keys(OPS_METRICS).find((k) => k.toLowerCase().includes(metric.toLowerCase()));
  if (!key) {
    return { error: `Unknown metric '${metric}'`, available: Object.keys(OPS_METRICS).join(", ") };
  }
  return { [key]: OPS_METRICS[key as keyof typeof OPS_METRICS] };
}

export function proposeWorkflowAction(input: {
  actionType: "compliance_escalation" | "it_provisioning" | "onboarding_handoff";
  targetSystem: string;
  summary: string;
}): WorkflowActionDraft {
  const digest = crypto
    .createHash("sha256")
    .update(`${input.actionType}:${input.targetSystem}:${input.summary}`)
    .digest("hex")
    .slice(0, 12);
  const idempotencyKey = `idem_${digest}`;
  const existing = pendingActions.find((a) => a.idempotencyKey === idempotencyKey);
  if (existing) return existing;

  const draft: WorkflowActionDraft = {
    id: `mcp-wf-${String(pendingActions.length + 1).padStart(3, "0")}`,
    idempotencyKey,
    actionType: input.actionType,
    targetSystem: input.targetSystem,
    summary: input.summary,
    status: "pending_approval",
    createdAt: new Date().toISOString(),
  };
  pendingActions.push(draft);
  return draft;
}

export function listPendingWorkflows(): WorkflowActionDraft[] {
  return [...pendingActions];
}
