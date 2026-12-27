import crypto from "node:crypto";
import type {
  ChatResponse,
  DocumentChunk,
  DocumentRecord,
  EvalCaseResult,
  EvalSummary,
  TraceSpan,
  UserRole,
  WorkflowProposal,
} from "./types";

const AI_ENGINE_URL = process.env.AI_ENGINE_URL;

export async function proxyToFastAPI<T>(
  path: string,
  init?: RequestInit
): Promise<T | null> {
  if (!AI_ENGINE_URL) return null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    const res = await fetch(`${AI_ENGINE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "what", "when", "where", "which", "who", "how", "can",
  "does", "must", "into", "their", "about", "our", "your", "all", "any", "not",
  "is", "on", "in", "of", "to", "or", "be", "at", "by", "as", "it", "an",
]);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (t) => t.length > 1 && !STOPWORDS.has(t)
  );
}

const SEED_DOCS = [
  {
    id: "doc-sop-01",
    code: "SOP-01",
    title: "Adviser Onboarding & Post-Agreement Automation SOP",
    category: "Onboarding",
    source: "seeded-policy",
    content:
      "Section 1.1 Scope: All newly contracted financial advisers must complete a structured 8-function onboarding journey spanning Recruitment, Compliance, Licensing, IT Provisioning, Finance, Operations, Marketing, and Training.\n\nSection 1.2 Automated Post-Agreement Actions: Once an adviser signs the representative agreement, OpsPilot triggers 4 automated post-agreement actions upon manager approval: (1) Create IAM & SSO account ticket in IT Provisioning, (2) Dispatch KYC & MAS/regulatory verification packet to Compliance, (3) Register commission profile in Finance ERP, and (4) Schedule mandatory onboarding orientation in Operations.\n\nSection 1.3 SLA Targets: Recruitment handoff to Compliance must occur within 4 business hours of agreement signing. Full IT account provisioning SLA is 24 hours. Any onboarding case stalled longer than 48 hours must trigger an automated escalation workflow.",
  },
  {
    id: "doc-sop-02",
    code: "SOP-02",
    title: "KYC, AML & Compliance Escalation Policy",
    category: "Compliance",
    source: "seeded-policy",
    content:
      "Section 2.1 KYC Verification: Every client and newly onboarded adviser requires verified government ID, proof of residence dated within 90 days, and sanctions/PEP screening prior to account activation.\n\nSection 2.2 Missing Documentation Protocol: If mandatory KYC documents are incomplete or expired, onboarding must be placed on compliance hold and a compliance escalation ticket must be created with severity HIGH and a 24-hour resolution SLA.\n\nSection 2.3 Human-in-the-Loop Mandate: AI agents may draft compliance escalations and summarize missing items, but all external notifications and status holds require explicit human Admin or Compliance Officer approval before execution.",
  },
  {
    id: "doc-sop-03",
    code: "SOP-03",
    title: "IT Provisioning, RBAC & Access Control Standards",
    category: "IT & Security",
    source: "seeded-policy",
    content:
      "Section 3.1 Role-Based Access Control (RBAC): OpsPilot enforces three roles: Admin (full read, write, workflow approval, and eval execution), Analyst (document upload, RAG queries, and workflow proposal), and Viewer (read-only access to approved insights and metrics).\n\nSection 3.2 Provisioning SLA: Standard laptop, corporate email, and CRM/advisory portal access must be provisioned within 1 business day (24 hours) after Compliance clearance. Privileged admin elevation requires MFA and quarterly access review.\n\nSection 3.3 Idempotency & Audit Trail: Every automated IT provisioning job must carry a deterministic idempotency key to prevent duplicate accounts during network retries, and every execution span must be logged for 365 days.",
  },
  {
    id: "doc-sop-04",
    code: "SOP-04",
    title: "Advisory Operations KPIs & Performance Benchmarks",
    category: "Operations",
    source: "seeded-policy",
    content:
      "Section 4.1 Platform Benchmarks: Internal advisory platforms must maintain visible content load times under 1.5 seconds (current baseline: 1.31s across 30+ modules) and Lighthouse Performance scores of 90+ on public web properties.\n\nSection 4.2 AI Assistant Quality Gates: Before deploying prompt or retrieval updates, the automated evaluation suite must pass at least 90% of golden test cases with p95 response latency below 2,500ms and zero fabricated policy citations.\n\nSection 4.3 Quarterly Metrics Snapshot: Active advisers using AI assistant: 312; Onboarding handoffs automated per quarter: 486; Average manual handoff time saved: 68%; Open compliance escalations: 3 (all within 24h SLA).",
  },
];

const OPS_METRICS = {
  active_advisers: 312,
  modules_monitored: 34,
  visible_load_time_sec: 1.31,
  lighthouse_performance: 96,
  onboarding_functions_connected: 8,
  automated_post_agreement_actions: 4,
  open_compliance_escalations: 3,
  pending_onboarding_cases: 11,
  avg_handoff_time_saved_pct: 68,
};

interface LocalState {
  documents: DocumentRecord[];
  chunks: Array<DocumentChunk & { tokens: Set<string> }>;
  workflows: WorkflowProposal[];
  docCounter: number;
  wfCounter: number;
}

const globalRef = globalThis as unknown as { __opspilotState?: LocalState };

function indexDocumentIntoState(
  state: LocalState,
  doc: { id: string; code: string; title: string; category: string; content: string; source: string }
): DocumentRecord {
  const paragraphs = doc.content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const now = new Date().toISOString();

  paragraphs.forEach((para, idx) => {
    const match = para.match(/^(Section\s+[\d.]+[^:]*):/);
    const section = match ? match[1] : `Chunk ${idx + 1}`;
    const fullText = `${doc.code} ${doc.title} ${doc.category} ${para}`;
    state.chunks.push({
      chunk_id: `${doc.code}-c${idx + 1}`,
      doc_id: doc.id,
      doc_title: doc.title,
      section,
      text: para,
      score: 0,
      tokens: new Set(tokenize(fullText)),
    });
  });

  const record: DocumentRecord = {
    id: doc.id,
    code: doc.code,
    title: doc.title,
    category: doc.category,
    status: "indexed",
    chunk_count: paragraphs.length,
    word_count: doc.content.trim().split(/\s+/).length,
    updated_at: now,
    source: doc.source,
  };
  state.documents.unshift(record);
  return record;
}

function getState(): LocalState {
  if (globalRef.__opspilotState) return globalRef.__opspilotState;

  const state: LocalState = {
    documents: [],
    chunks: [],
    workflows: [],
    docCounter: 0,
    wfCounter: 0,
  };

  for (const d of SEED_DOCS) {
    indexDocumentIntoState(state, d);
  }
  state.docCounter = SEED_DOCS.length;

  const now = new Date().toISOString();
  state.workflows = [
    {
      id: "wf-002",
      idempotency_key: "idem_4b9a81f0c321",
      title: "Escalate Delayed KYC Packet — Adviser #ADV-418",
      action_type: "compliance_escalation",
      target_system: "Compliance Desk (Jira + Slack #compliance-alerts)",
      summary:
        "Proof of residence expired (>90 days) per SOP-02 §2.1. Proposes HIGH severity escalation with 24h SLA.",
      payload: { adviser_id: "ADV-418", severity: "HIGH", sla_hours: 24, policy: "SOP-02" },
      status: "pending_approval",
      attempts: 0,
      created_at: now,
      updated_at: now,
      approved_by: null,
    },
    {
      id: "wf-001",
      idempotency_key: "idem_9f22c8a71b04",
      title: "Provision IT SSO & Advisory Portal — Adviser #ADV-412",
      action_type: "it_provisioning",
      target_system: "IT Provisioning API (Okta + Advisory Portal)",
      summary:
        "Agreement signed & Compliance cleared. Dispatched SSO + portal access within 24h SLA (SOP-03 §3.2).",
      payload: { adviser_id: "ADV-412", role: "adviser", sla_hours: 24, policy: "SOP-03" },
      status: "completed",
      attempts: 1,
      created_at: now,
      updated_at: now,
      approved_by: "ops-admin@opspilot.dev",
    },
  ];
  state.wfCounter = 2;

  globalRef.__opspilotState = state;
  return state;
}

export function localListDocuments(): DocumentRecord[] {
  return getState().documents;
}

export function localIngestDocument(input: {
  title: string;
  category?: string;
  content: string;
}): DocumentRecord {
  const state = getState();
  state.docCounter += 1;
  const code = `DOC-${String(state.docCounter).padStart(2, "0")}`;
  return indexDocumentIntoState(state, {
    id: `doc-custom-${state.docCounter}`,
    code,
    title: input.title,
    category: input.category || "Operations",
    content: input.content,
    source: "manual-upload",
  });
}

function searchChunks(query: string, topK = 3): DocumentChunk[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];
  const state = getState();
  const scored = state.chunks
    .map((c) => {
      const overlap = qTokens.filter((t) => c.tokens.has(t)).length / qTokens.length;
      const score = Number(overlap.toFixed(3));
      return { chunk: c, score };
    })
    .filter((item) => item.score >= 0.16)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map(({ chunk, score }) => ({
    chunk_id: chunk.chunk_id,
    doc_id: chunk.doc_id,
    doc_title: chunk.doc_title,
    section: chunk.section,
    text: chunk.text,
    score,
  }));
}

export function localListWorkflows(): WorkflowProposal[] {
  return getState().workflows;
}

export function localApproveWorkflow(
  id: string,
  approvedBy = "ops-admin@opspilot.dev"
): WorkflowProposal | null {
  const state = getState();
  const idx = state.workflows.findIndex((w) => w.id === id);
  if (idx === -1) return null;
  const current = state.workflows[idx];
  if (current.status === "completed") return current;
  const updated: WorkflowProposal = {
    ...current,
    status: "completed",
    attempts: current.attempts + 1,
    approved_by: approvedBy,
    updated_at: new Date().toISOString(),
  };
  state.workflows[idx] = updated;
  return updated;
}

export function localRejectWorkflow(
  id: string,
  rejectedBy = "ops-admin@opspilot.dev"
): WorkflowProposal | null {
  const state = getState();
  const idx = state.workflows.findIndex((w) => w.id === id);
  if (idx === -1) return null;
  const updated: WorkflowProposal = {
    ...state.workflows[idx],
    status: "rejected",
    approved_by: rejectedBy,
    updated_at: new Date().toISOString(),
  };
  state.workflows[idx] = updated;
  return updated;
}

const METRIC_KW = [
  "kpi", "metric", "metrics", "how many", "adviser", "advisers",
  "load time", "lighthouse", "saved", "snapshot", "open compliance",
];
const WORKFLOW_KW = [
  "escalate", "create ticket", "create a compliance ticket", "trigger",
  "dispatch", "provision it", "provision sso", "schedule",
];
const INFO_PREFIXES = ["what ", "why ", "how ", "explain ", "can ai", "describe ", "list "];

export function localChat(message: string, role: UserRole = "admin"): ChatResponse {
  const start = Date.now();
  const lower = message.toLowerCase();
  const hits = searchChunks(message, 3);
  const traces: TraceSpan[] = [
    {
      span_id: `sp-${crypto.randomBytes(4).toString("hex")}`,
      tool_name: "mcp.search_documents",
      status: "success",
      duration_ms: 24,
      input: { query: message, top_k: 3 },
      output_summary: hits.length
        ? `Retrieved ${hits.length} grounded chunks`
        : "No policy chunks above threshold",
      output_payload: {
        hits: hits.map((h) => ({ chunk_id: h.chunk_id, score: h.score, section: h.section })),
      },
    },
  ];

  const usedMetrics = METRIC_KW.some((k) => lower.includes(k));
  if (usedMetrics) {
    traces.push({
      span_id: `sp-${crypto.randomBytes(4).toString("hex")}`,
      tool_name: "mcp.query_ops_metrics",
      status: "success",
      duration_ms: 14,
      input: { scope: "quarterly_advisory_ops" },
      output_summary: `Loaded ${Object.keys(OPS_METRICS).length} live operational KPIs`,
      output_payload: OPS_METRICS,
    });
  }

  let proposedWorkflow: WorkflowProposal | null = null;
  const isInfoOnly = INFO_PREFIXES.some((p) => lower.trim().startsWith(p));
  const wantsWorkflow = !isInfoOnly && WORKFLOW_KW.some((k) => lower.includes(k));

  if (wantsWorkflow && (role === "admin" || role === "analyst")) {
    const state = getState();
    const isProvision = lower.includes("provision") || lower.includes("access");
    const isOnboard = lower.includes("onboard") || lower.includes("agreement");
    const actionType = isProvision
      ? "it_provisioning"
      : isOnboard
        ? "onboarding_handoff"
        : "compliance_escalation";
    const targetSystem = isProvision
      ? "IT Provisioning API (Okta + Advisory Portal)"
      : isOnboard
        ? "IT + Compliance + Finance ERP + Operations"
        : "Compliance Desk (Jira + Slack #compliance-alerts)";
    const idemKey = `idem_${crypto
      .createHash("sha256")
      .update(`${actionType}:${message.slice(0, 60)}`)
      .digest("hex")
      .slice(0, 12)}`;

    const existing = state.workflows.find((w) => w.idempotency_key === idemKey);
    if (existing) {
      proposedWorkflow = existing;
    } else {
      state.wfCounter += 1;
      const now = new Date().toISOString();
      proposedWorkflow = {
        id: `wf-${String(state.wfCounter).padStart(3, "0")}`,
        idempotency_key: idemKey,
        title: isProvision
          ? "Provision IT SSO & Portal Access"
          : isOnboard
            ? "Trigger 4 Post-Agreement Onboarding Actions"
            : "Create HIGH-Severity Compliance Escalation",
        action_type: actionType,
        target_system: targetSystem,
        summary: isProvision
          ? "Proposed per SOP-03 §3.2 (24h SLA, deterministic idempotency key)."
          : isOnboard
            ? "Proposed per SOP-01 §1.2 to automate handoffs across 8 business functions."
            : "Proposed per SOP-02 §2.2 with 24-hour resolution SLA. Requires Admin approval.",
        payload: { trigger: message.slice(0, 80), sla_hours: 24 },
        status: "pending_approval",
        attempts: 0,
        created_at: now,
        updated_at: now,
        approved_by: null,
      };
      state.workflows.unshift(proposedWorkflow);
    }

    traces.push({
      span_id: `sp-${crypto.randomBytes(4).toString("hex")}`,
      tool_name: "mcp.propose_workflow_action",
      status: "success",
      duration_ms: 19,
      input: { action_type: proposedWorkflow.action_type, role },
      output_summary: `Queued ${proposedWorkflow.id} (${proposedWorkflow.idempotency_key}) awaiting approval`,
      output_payload: {
        workflow_id: proposedWorkflow.id,
        idempotency_key: proposedWorkflow.idempotency_key,
        status: proposedWorkflow.status,
      },
    });
  }

  let reply = "";
  if (hits.length === 0 && !usedMetrics) {
    reply =
      "I could not find grounded information in the indexed OpsPilot SOPs or operational metrics to answer that request. To avoid fabricating policy details, please upload the relevant SOP document in Documents or ask about adviser onboarding (SOP-01), KYC/AML compliance (SOP-02), IT/RBAC SLAs (SOP-03), or operational KPIs (SOP-04).";
  } else {
    const parts: string[] = [];
    if (hits.length > 0) {
      const lead = hits[0];
      const code = lead.chunk_id.split("-c")[0];
      parts.push(`Based on ${lead.doc_title} [${code} · ${lead.section}], ${lead.text}`);
      if (hits.length > 1) {
        const sec = hits[1];
        const secCode = sec.chunk_id.split("-c")[0];
        parts.push(`Additionally, [${secCode} · ${sec.section}] specifies: ${sec.text}`);
      }
    }
    if (usedMetrics) {
      parts.push(
        `Live Ops Snapshot: ${OPS_METRICS.active_advisers} active advisers using AI assistant, ${OPS_METRICS.visible_load_time_sec}s visible load time across ${OPS_METRICS.modules_monitored} modules, ${OPS_METRICS.lighthouse_performance}+ Lighthouse Performance score, ${OPS_METRICS.avg_handoff_time_saved_pct}% handoff time saved, and ${OPS_METRICS.open_compliance_escalations} open compliance escalations.`
      );
    }
    if (proposedWorkflow) {
      parts.push(
        `Human-in-the-Loop Action Proposed: Drafted workflow ${proposedWorkflow.id} (${proposedWorkflow.title}, key ${proposedWorkflow.idempotency_key}). Per SOP-02 §2.3, review and click Approve & Dispatch before any external action runs.`
      );
    } else if (wantsWorkflow && role === "viewer") {
      parts.push(
        "RBAC Notice (SOP-03 §3.1): Your active role is Viewer (read-only). Switch to Analyst or Admin in the top command bar to propose or approve workflow actions."
      );
    }
    reply = parts.join("\n\n");
  }

  const latencyMs = Math.max(58, Date.now() - start + 52);
  const estimatedTokens = Math.max(95, Math.round((message.split(/\s+/).length + reply.split(/\s+/).length) * 1.4));

  return {
    reply,
    citations: hits,
    traces,
    proposed_workflow: proposedWorkflow,
    latency_ms: latencyMs,
    estimated_tokens: estimatedTokens,
    mode: "demo",
  };
}

const EVAL_CASES: Array<{
  case_id: string;
  query: string;
  expected_doc_code: string | null;
  expected_tool: string;
  expect_workflow: boolean;
}> = [
  {
    case_id: "eval-01",
    query: "How many business functions does the adviser onboarding journey span and what are the 4 automated post-agreement actions?",
    expected_doc_code: "SOP-01",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-02",
    query: "What is the SLA for recruitment handoff to compliance after agreement signing?",
    expected_doc_code: "SOP-01",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-03",
    query: "What proof of residence and KYC documents are required prior to account activation?",
    expected_doc_code: "SOP-02",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-04",
    query: "Escalate missing KYC proof of residence for Adviser ADV-501 and create a compliance ticket",
    expected_doc_code: "SOP-02",
    expected_tool: "mcp.propose_workflow_action",
    expect_workflow: true,
  },
  {
    case_id: "eval-05",
    query: "Can AI agents send external compliance notifications without human approval?",
    expected_doc_code: "SOP-02",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-06",
    query: "Explain the three RBAC roles in OpsPilot and what Viewer permissions allow.",
    expected_doc_code: "SOP-03",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-07",
    query: "Provision IT SSO and advisory portal access for newly cleared adviser ADV-509",
    expected_doc_code: "SOP-03",
    expected_tool: "mcp.propose_workflow_action",
    expect_workflow: true,
  },
  {
    case_id: "eval-08",
    query: "Why must automated IT provisioning jobs include a deterministic idempotency key?",
    expected_doc_code: "SOP-03",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-09",
    query: "Show me the quarterly operational KPIs including active advisers and visible load time",
    expected_doc_code: "SOP-04",
    expected_tool: "mcp.query_ops_metrics",
    expect_workflow: false,
  },
  {
    case_id: "eval-10",
    query: "What eval pass rate and p95 latency quality gates are required before deploying AI updates?",
    expected_doc_code: "SOP-04",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-11",
    query: "Trigger onboarding post-agreement actions for new adviser ADV-610",
    expected_doc_code: "SOP-01",
    expected_tool: "mcp.propose_workflow_action",
    expect_workflow: true,
  },
  {
    case_id: "eval-12",
    query: "What is the secret banana smoothie recipe on Mars?",
    expected_doc_code: null,
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
];

export function localRunEvals(): EvalSummary {
  const results: EvalCaseResult[] = [];
  const latencies: number[] = [];
  let citationHits = 0;
  let toolHits = 0;

  for (const c of EVAL_CASES) {
    const res = localChat(c.query, "admin");
    latencies.push(res.latency_ms);
    const citedCodes = res.citations.map((h) => h.chunk_id.split("-c")[0]);
    const citationHit =
      c.expected_doc_code === null
        ? citedCodes.length === 0 && res.reply.toLowerCase().includes("could not find grounded information")
        : citedCodes.includes(c.expected_doc_code);
    const usedTools = res.traces.map((t) => t.tool_name);
    const toolHit = usedTools.includes(c.expected_tool);
    const workflowHit = c.expect_workflow
      ? res.proposed_workflow !== null
      : res.proposed_workflow === null;
    const passed = citationHit && toolHit && workflowHit;
    if (citationHit) citationHits += 1;
    if (toolHit) toolHits += 1;

    results.push({
      case_id: c.case_id,
      query: c.query,
      expected_doc_code: c.expected_doc_code,
      expected_tool: c.expected_tool,
      passed,
      citation_hit: citationHit,
      tool_hit: toolHit,
      workflow_hit: workflowHit,
      latency_ms: res.latency_ms,
      notes: passed ? "PASS" : `citation=${citationHit}, tool=${toolHit}, wf=${workflowHit}`,
    });
  }

  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(0.95 * sorted.length) - 1));

  return {
    total,
    passed: passedCount,
    pass_rate: Number((passedCount / total).toFixed(4)),
    citation_accuracy: Number((citationHits / total).toFixed(4)),
    tool_accuracy: Number((toolHits / total).toFixed(4)),
    p95_latency_ms: sorted[p95Idx] ?? 0,
    ran_at: new Date().toISOString(),
    results,
  };
}
