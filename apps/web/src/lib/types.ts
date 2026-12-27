export type UserRole = "admin" | "analyst" | "viewer";

export interface DocumentChunk {
  chunk_id: string;
  doc_id: string;
  doc_title: string;
  section: string;
  text: string;
  score: number;
}

export interface DocumentRecord {
  id: string;
  code: string;
  title: string;
  category: string;
  status: "queued" | "processing" | "indexed" | "failed";
  chunk_count: number;
  word_count: number;
  updated_at: string;
  source: string;
}

export interface TraceSpan {
  span_id: string;
  tool_name: string;
  status: "success" | "running" | "error";
  duration_ms: number;
  input: Record<string, unknown>;
  output_summary: string;
  output_payload: Record<string, unknown>;
}

export interface WorkflowProposal {
  id: string;
  idempotency_key: string;
  title: string;
  action_type:
    | "expense_approval"
    | "it_provisioning"
    | "onboarding_handoff"
    | "security_escalation";
  target_system: string;
  summary: string;
  payload: Record<string, unknown>;
  status: "pending_approval" | "queued" | "completed" | "rejected";
  attempts: number;
  created_at: string;
  updated_at: string;
  approved_by?: string | null;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  content: string;
  timestamp: string;
  citations?: DocumentChunk[];
  traces?: TraceSpan[];
  proposed_workflow?: WorkflowProposal | null;
  latency_ms?: number;
  estimated_tokens?: number;
  mode?: "demo" | "live";
}

export interface ChatResponse {
  reply: string;
  citations: DocumentChunk[];
  traces: TraceSpan[];
  proposed_workflow: WorkflowProposal | null;
  latency_ms: number;
  estimated_tokens: number;
  mode: "demo" | "live";
}

export interface EvalCaseResult {
  case_id: string;
  query: string;
  expected_doc_code: string | null;
  expected_tool: string;
  passed: boolean;
  citation_hit: boolean;
  tool_hit: boolean;
  workflow_hit: boolean;
  latency_ms: number;
  notes: string;
}

export interface EvalSummary {
  total: number;
  passed: number;
  pass_rate: number;
  citation_accuracy: number;
  tool_accuracy: number;
  p95_latency_ms: number;
  ran_at: string;
  results: EvalCaseResult[];
}
