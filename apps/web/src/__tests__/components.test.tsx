import { fireEvent, render, screen } from "@testing-library/react";
import { ApprovalActionCard } from "@/components/ai/ApprovalActionCard";
import { CitationChip } from "@/components/ai/CitationChip";
import { ToolTraceCard } from "@/components/ai/ToolTraceCard";
import type { WorkflowProposal } from "@/lib/types";

const sampleWorkflow: WorkflowProposal = {
  id: "req-100",
  idempotency_key: "idem_abc123def456",
  title: "Approve Home-Office Monitor Reimbursement ($450)",
  action_type: "expense_approval",
  target_system: "Finance Reimbursement",
  summary: "Within $1,500 Year-1 home-office stipend (HB-02 §2.1).",
  payload: { amount_usd: 450 },
  status: "pending_approval",
  attempts: 0,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe("OpsPilot Design System & AI Components", () => {
  it("renders CitationChip with SOP code and fires click handler", () => {
    const onClick = jest.fn();
    render(
      <CitationChip
        chunk={{
          chunk_id: "SOP-01-c2",
          doc_id: "doc-sop-01",
          doc_title: "Adviser Onboarding SOP",
          section: "Section 1.2",
          text: "4 automated post-agreement actions",
          score: 0.91,
        }}
        onClick={onClick}
      />
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("SOP-01")).toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("expands ToolTraceCard JSON payload on click", () => {
    render(
      <ToolTraceCard
        span={{
          span_id: "sp-1",
          tool_name: "mcp.search_documents",
          status: "success",
          duration_ms: 21,
          input: { query: "onboarding" },
          output_summary: "Retrieved 2 chunks",
          output_payload: { count: 2 },
        }}
      />
    );
    expect(screen.queryByText(/Output Payload/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText(/Output Payload/i)).toBeInTheDocument();
  });

  it("enforces RBAC: disables approval buttons for Viewer and enables for Admin", () => {
    const onApprove = jest.fn();
    const { rerender } = render(
      <ApprovalActionCard workflow={sampleWorkflow} role="viewer" onApprove={onApprove} />
    );
    expect(screen.getByRole("button", { name: /Approve & Dispatch/i })).toBeDisabled();

    rerender(
      <ApprovalActionCard workflow={sampleWorkflow} role="admin" onApprove={onApprove} />
    );
    const approveBtn = screen.getByRole("button", { name: /Approve & Dispatch/i });
    expect(approveBtn).toBeEnabled();
    fireEvent.click(approveBtn);
    expect(onApprove).toHaveBeenCalledWith("req-100");
  });
});
