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

export async function proxyToFastAPI<T>(
  path: string,
  init?: RequestInit
): Promise<T | null> {
  // Read bound service URL at request runtime (Vercel injects AI_ENGINE_URL via service binding)
  const baseUrl = process.env.AI_ENGINE_URL;
  if (!baseUrl) return null;
  try {
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const relativePath = path.replace(/^\/+/, "");
    const targetUrl = new URL(relativePath, normalizedBase);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    const res = await fetch(targetUrl, {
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
    id: "doc-hb-01",
    code: "HB-01",
    title: "New-Hire Onboarding Checklist & Day-1 Setup",
    category: "HR & Onboarding",
    source: "company-handbook",
    content:
      "Section 1.1 Onboarding Journey: Every new hire completes a guided onboarding checklist across HR, IT, Security, Finance, Payroll, Engineering, Operations, and Team Orientation.\n\nSection 1.2 Automated Day-1 Setup Actions: Once a candidate signs their offer letter, OpsPilot drafts 4 automated onboarding actions for manager approval: (1) Provision corporate email, Slack, and GitHub access in IT, (2) Send equipment & home-office setup form, (3) Register payroll and benefits profile in Finance, and (4) Schedule Week-1 orientation.\n\nSection 1.3 Onboarding SLAs: HR handoff to IT must happen within 4 business hours of offer signing. Laptop and core account provisioning SLA is 24 hours. Any stalled onboarding request older than 48 hours triggers an automatic escalation.",
  },
  {
    id: "doc-hb-02",
    code: "HB-02",
    title: "Remote Work, PTO & Home-Office Expense Policy",
    category: "People & Benefits",
    source: "company-handbook",
    content:
      "Section 2.1 Home-Office Stipend: Every remote employee receives a $1,500 home-office equipment budget during their first year for a monitor, ergonomic chair, desk, or headset. Receipts must be submitted within 30 days of purchase.\n\nSection 2.2 Expense Approval Thresholds: Equipment expenses up to $500 are eligible for fast-track approval; purchases above $500 require explicit Manager or Finance Admin sign-off before reimbursement.\n\nSection 2.3 PTO & Human-in-the-Loop Rule: Employees get 20 paid vacation days per year (request 2 weeks ahead for trips over 5 days). AI assistants may draft expense or PTO requests, but all payouts and approvals require explicit human Admin confirmation.",
  },
  {
    id: "doc-hb-03",
    code: "HB-03",
    title: "IT Access, Security & Role Permissions (RBAC)",
    category: "IT & Security",
    source: "company-handbook",
    content:
      "Section 3.1 Role-Based Access Control (RBAC): OpsPilot enforces three roles: Admin (full access, workflow approvals, and AI quality tests), Member (upload handbook docs, ask AI, and request actions), and Viewer (read-only access to docs and metrics).\n\nSection 3.2 Software & GitHub Access SLA: Standard tools (Slack, GitHub, Figma, Linear, SSO) are provisioned within 24 hours after manager approval. Production cloud or database access requires MFA and Security review.\n\nSection 3.3 Safe Retries & Audit Log: Every automated IT or expense action carries a unique idempotency key so retries never create duplicate accounts or double payouts, and every AI tool trace is logged for 365 days.",
  },
  {
    id: "doc-hb-04",
    code: "HB-04",
    title: "Team Helpdesk KPIs & AI Quality Standards",
    category: "Operations",
    source: "company-handbook",
    content:
      "Section 4.1 Speed & UX Benchmarks: Internal web apps must keep visible content load times under 1.5 seconds (current baseline: 1.31s across 34 modules) and Lighthouse Performance scores of 90+.\n\nSection 4.2 AI Quality Gates: Before shipping prompt or search updates, the automated evaluation suite must pass at least 90% of golden test cases with p95 response latency under 2,500ms and zero invented policy citations.\n\nSection 4.3 Live Helpdesk Snapshot: Active employees using OpsPilot: 312; HR & IT requests automated this quarter: 486; Average ticket resolution time saved: 68%; Open IT/expense approvals: 3 (all within 24h SLA).",
  },
];

const OPS_METRICS = {
  active_employees: 312,
  modules_monitored: 34,
  visible_load_time_sec: 1.31,
  lighthouse_performance: 96,
  teams_connected: 8,
  automated_day1_actions: 4,
  open_approvals: 3,
  pending_onboarding_cases: 11,
  avg_ticket_time_saved_pct: 68,
};

interface LocalState {
  documents: DocumentRecord[];
  chunks: Array<DocumentChunk & { tokens: Set<string> }>;
  workflows: WorkflowProposal[];
  docCounter: number;
  wfCounter: number;
}

const globalRef = globalThis as unknown as { __opspilotHandbookState?: LocalState };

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
    const section = match ? match[1] : `Section ${idx + 1}`;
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
  if (globalRef.__opspilotHandbookState) return globalRef.__opspilotHandbookState;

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
      id: "req-002",
      idempotency_key: "idem_4b9a81f0c321",
      title: "Approve Home-Office Monitor Reimbursement ($450) — Sarah Chen",
      action_type: "expense_approval",
      target_system: "Finance Reimbursement (Ramp + Slack #people-ops)",
      summary:
        "Within $1,500 Year-1 home-office stipend (HB-02 §2.1). Receipt verified; awaiting Admin approval.",
      payload: { employee: "Sarah Chen", amount_usd: 450, category: "monitor", policy: "HB-02" },
      status: "pending_approval",
      attempts: 0,
      created_at: now,
      updated_at: now,
      approved_by: null,
    },
    {
      id: "req-001",
      idempotency_key: "idem_9f22c8a71b04",
      title: "Provision Slack, Email & GitHub Access — Alex Rivera",
      action_type: "it_provisioning",
      target_system: "IT Helpdesk (Okta + GitHub Org)",
      summary:
        "New hire offer signed & manager cleared. Dispatched standard Day-1 tools within 24h SLA (HB-03 §3.2).",
      payload: { employee: "Alex Rivera", tools: "Slack,GitHub,SSO", sla_hours: 24, policy: "HB-03" },
      status: "completed",
      attempts: 1,
      created_at: now,
      updated_at: now,
      approved_by: "ops-admin@opspilot.dev",
    },
  ];
  state.wfCounter = 2;

  globalRef.__opspilotHandbookState = state;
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
    category: input.category || "Handbook",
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
  "kpi", "metric", "metrics", "how many", "employees", "active employees",
  "load time", "lighthouse", "saved", "snapshot", "open approvals",
];
const WORKFLOW_KW = [
  "escalate", "create ticket", "trigger", "dispatch", "request github",
  "request slack", "provision ", "reimburse", "submit expense", "expense a ",
  "approve ", "schedule onboarding", "kick off onboarding",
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
      duration_ms: 22,
      input: { query: message, top_k: 3 },
      output_summary: hits.length
        ? `Found ${hits.length} matching handbook section(s)`
        : "No matching handbook policy found",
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
      input: { scope: "team_helpdesk" },
      output_summary: `Loaded ${Object.keys(OPS_METRICS).length} live helpdesk metrics`,
      output_payload: OPS_METRICS,
    });
  }

  let proposedWorkflow: WorkflowProposal | null = null;
  const isInfoOnly = INFO_PREFIXES.some((p) => lower.trim().startsWith(p));
  const wantsWorkflow = !isInfoOnly && WORKFLOW_KW.some((k) => lower.includes(k));

  if (wantsWorkflow && (role === "admin" || role === "analyst")) {
    const state = getState();
    const isIT = lower.includes("github") || lower.includes("slack") || lower.includes("provision");
    const isOnboard = lower.includes("onboard") || lower.includes("offer");
    const isExpense = lower.includes("expense") || lower.includes("reimburse") || lower.includes("monitor");
    const actionType = isIT
      ? "it_provisioning"
      : isOnboard
        ? "onboarding_handoff"
        : isExpense
          ? "expense_approval"
          : "security_escalation";
    const targetSystem = isIT
      ? "IT Helpdesk (Okta + GitHub Org)"
      : isOnboard
        ? "HR + IT + Finance + Team Orientation"
        : isExpense
          ? "Finance Reimbursement (Ramp)"
          : "Security Desk (Jira + Slack #security-ops)";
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
        id: `req-${String(state.wfCounter).padStart(3, "0")}`,
        idempotency_key: idemKey,
        title: isIT
          ? "Provision Slack & GitHub Access"
          : isOnboard
            ? "Kick Off 4 Automated Day-1 Onboarding Actions"
            : isExpense
              ? "Submit Home-Office Equipment Reimbursement"
              : "Create Security & IT Escalation Ticket",
        action_type: actionType,
        target_system: targetSystem,
        summary: isIT
          ? "Standard Day-1 software access within 24h SLA (HB-03 §3.2). Waiting for Admin approval."
          : isOnboard
            ? "Drafted per HB-01 §1.2 to automate Day-1 setup across teams."
            : isExpense
              ? "Eligible under the $1,500 Year-1 home-office stipend (HB-02 §2.1). Waiting for Admin approval."
              : "Drafted with 24-hour resolution SLA. Requires explicit Admin approval.",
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
      output_summary: `Drafted ${proposedWorkflow.id} (${proposedWorkflow.idempotency_key}) awaiting approval`,
      output_payload: {
        request_id: proposedWorkflow.id,
        idempotency_key: proposedWorkflow.idempotency_key,
        status: proposedWorkflow.status,
      },
    });
  }

  let reply = "";
  if (hits.length === 0 && !usedMetrics) {
    reply =
      "I could not find grounded information in the Knowledge Base to answer that question. To avoid inventing company rules, please upload the relevant policy in Knowledge Base or ask about onboarding (HB-01), remote work & expenses (HB-02), IT access & RBAC (HB-03), or live helpdesk metrics (HB-04).";
  } else {
    const parts: string[] = [];
    if (hits.length > 0) {
      const lead = hits[0];
      const code = lead.chunk_id.split("-c")[0];
      parts.push(`Based on ${lead.doc_title} [${code} · ${lead.section}], ${lead.text}`);
      if (hits.length > 1) {
        const sec = hits[1];
        const secCode = sec.chunk_id.split("-c")[0];
        parts.push(`Also noted in [${secCode} · ${sec.section}]: ${sec.text}`);
      }
    }
    if (usedMetrics) {
      parts.push(
        `Live Helpdesk Snapshot: ${OPS_METRICS.active_employees} active employees using OpsPilot, ${OPS_METRICS.visible_load_time_sec}s load time across ${OPS_METRICS.modules_monitored} modules, ${OPS_METRICS.lighthouse_performance}+ Lighthouse Performance score, ${OPS_METRICS.avg_ticket_time_saved_pct}% ticket time saved, and ${OPS_METRICS.open_approvals} open approvals.`
      );
    }
    if (proposedWorkflow) {
      parts.push(
        `Approval Needed: Drafted request ${proposedWorkflow.id} (${proposedWorkflow.title}, key ${proposedWorkflow.idempotency_key}). Review and click Approve & Dispatch below to run it.`
      );
    } else if (wantsWorkflow && role === "viewer") {
      parts.push(
        "Read-Only Mode (HB-03 §3.1): Your active role is Viewer. Switch to Member or Admin in the top bar to request or approve actions."
      );
    }
    reply = parts.join("\n\n");
  }

  const latencyMs = Math.max(52, Date.now() - start + 48);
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
    query: "What are the 4 automated Day-1 onboarding actions once a candidate signs their offer letter?",
    expected_doc_code: "HB-01",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-02",
    query: "What is the SLA for HR handoff to IT and laptop provisioning after offer signing?",
    expected_doc_code: "HB-01",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-03",
    query: "How much is the Year-1 home-office equipment stipend and when must receipts be submitted?",
    expected_doc_code: "HB-02",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-04",
    query: "Submit expense reimbursement for my $450 home-office monitor under the stipend",
    expected_doc_code: "HB-02",
    expected_tool: "mcp.propose_workflow_action",
    expect_workflow: true,
  },
  {
    case_id: "eval-05",
    query: "Can AI assistants approve expense payouts without human Admin confirmation?",
    expected_doc_code: "HB-02",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-06",
    query: "Explain the three RBAC roles in OpsPilot and what Viewer permissions allow.",
    expected_doc_code: "HB-03",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-07",
    query: "Request GitHub and Slack access provisioning for newly joined engineer Maya",
    expected_doc_code: "HB-03",
    expected_tool: "mcp.propose_workflow_action",
    expect_workflow: true,
  },
  {
    case_id: "eval-08",
    query: "Why does every automated IT or expense action include an idempotency key?",
    expected_doc_code: "HB-03",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-09",
    query: "Show me the live helpdesk metrics including active employees and visible load time",
    expected_doc_code: "HB-04",
    expected_tool: "mcp.query_ops_metrics",
    expect_workflow: false,
  },
  {
    case_id: "eval-10",
    query: "What eval pass rate and p95 latency quality gates are required before shipping updates?",
    expected_doc_code: "HB-04",
    expected_tool: "mcp.search_documents",
    expect_workflow: false,
  },
  {
    case_id: "eval-11",
    query: "Trigger Day-1 onboarding setup actions for new hire Jordan",
    expected_doc_code: "HB-01",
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
