"use client";

import { ApprovalActionCard } from "@/components/ai/ApprovalActionCard";
import { CitationChip } from "@/components/ai/CitationChip";
import { JobStatusRow } from "@/components/ai/JobStatusRow";
import { ToolTraceCard } from "@/components/ai/ToolTraceCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useWorkspaceStore } from "@/lib/store";

const TOKEN_SWATCHES = [
  { name: "--bg-canvas", label: "Canvas" },
  { name: "--bg-surface", label: "Surface" },
  { name: "--bg-elevated", label: "Elevated" },
  { name: "--accent-primary", label: "Electric Indigo" },
  { name: "--status-success", label: "Success" },
  { name: "--status-warning", label: "Warning" },
  { name: "--status-danger", label: "Danger" },
];

export default function DesignSystemPage() {
  const { theme, toggleTheme } = useWorkspaceStore();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">OpsPilot Design System</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Living specification of 2-layer CSS tokens, Slate + Electric Indigo palette, WCAG AA primitives, and AI domain components.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={toggleTheme}>
          Preview {theme === "dark" ? "Light" : "Dark"} Mode
        </Button>
      </div>

      {/* Semantic Color Tokens */}
      <Card>
        <CardHeader>
          <CardTitle>1. Semantic Surface &amp; Status Tokens</CardTitle>
          <CardDescription>
            Defined in <code>src/styles/tokens.css</code> with automatic Light/Dark parity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {TOKEN_SWATCHES.map((t) => (
              <div key={t.name} className="space-y-1.5">
                <div
                  className="h-12 rounded-md border border-[var(--border-strong)]"
                  style={{ backgroundColor: `var(${t.name})` }}
                />
                <div className="text-xs font-medium">{t.label}</div>
                <div className="font-mono-code text-[10px] text-[var(--text-muted)]">{t.name}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* UI Primitives */}
      <Card>
        <CardHeader>
          <CardTitle>2. Primitives (CVA + WCAG 2.1 AA Focus Rings)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">Primary Action</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">MCP Active</Badge>
            <Badge variant="success">Indexed</Badge>
            <Badge variant="warning">Pending Approval</Badge>
            <Badge variant="danger">DLQ Alert</Badge>
            <Badge variant="neutral">Tabular 1.31s</Badge>
          </div>
          <div className="max-w-sm">
            <Input placeholder="Accessible text input with Indigo focus ring..." />
          </div>
        </CardContent>
      </Card>

      {/* AI Domain Components */}
      <Card>
        <CardHeader>
          <CardTitle>3. AI &amp; Operations Domain Components</CardTitle>
          <CardDescription>
            Purpose-built components for grounded citations, MCP tool tracing, and human-in-the-loop safety.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <CitationChip
              chunk={{
                chunk_id: "SOP-01-c2",
                doc_id: "doc-sop-01",
                doc_title: "Adviser Onboarding SOP",
                section: "Section 1.2 Automated Actions",
                text: "Triggers 4 automated post-agreement actions.",
                score: 0.94,
              }}
            />
            <CitationChip
              active
              chunk={{
                chunk_id: "SOP-02-c2",
                doc_id: "doc-sop-02",
                doc_title: "KYC & AML Policy",
                section: "Section 2.2 Escalation",
                text: "HIGH severity escalation with 24h SLA.",
                score: 0.91,
              }}
            />
          </div>

          <ToolTraceCard
            span={{
              span_id: "sp-demo",
              tool_name: "mcp.search_documents",
              status: "success",
              duration_ms: 24,
              input: { query: "4 post-agreement actions", top_k: 3 },
              output_summary: "Retrieved 2 grounded chunks from pgvector",
              output_payload: { top_hit: "SOP-01-c2", score: 0.94 },
            }}
          />

          <JobStatusRow
            doc={{
              id: "doc-demo",
              code: "SOP-01",
              title: "Adviser Onboarding & Post-Agreement Automation SOP",
              category: "Onboarding",
              status: "indexed",
              chunk_count: 3,
              word_count: 148,
              updated_at: new Date().toISOString(),
              source: "seeded-policy",
            }}
          />

          <ApprovalActionCard
            role="admin"
            workflow={{
              id: "req-demo",
              idempotency_key: "idem_4b9a81f0c321",
              title: "Approve Home-Office Monitor Reimbursement ($450) — Sarah Chen",
              action_type: "expense_approval",
              target_system: "Finance Reimbursement (Ramp)",
              summary: "Within $1,500 Year-1 home-office stipend (HB-02 §2.1).",
              payload: { amount_usd: 450 },
              status: "pending_approval",
              attempts: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
