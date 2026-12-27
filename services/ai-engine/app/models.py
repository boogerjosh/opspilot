from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class DocumentCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    category: str = Field(default="Handbook", max_length=60)
    content: str = Field(..., min_length=20)
    source: str = Field(default="manual-upload")


class DocumentChunk(BaseModel):
    chunk_id: str
    doc_id: str
    doc_title: str
    section: str
    text: str
    score: float = 0.0


class DocumentRecord(BaseModel):
    id: str
    code: str
    title: str
    category: str
    status: Literal["queued", "processing", "indexed", "failed"] = "indexed"
    chunk_count: int
    word_count: int
    updated_at: str
    source: str = "seeded"


class TraceSpan(BaseModel):
    span_id: str
    tool_name: str
    status: Literal["success", "running", "error"]
    duration_ms: int
    input: dict[str, Any]
    output_summary: str
    output_payload: dict[str, Any] = Field(default_factory=dict)


class WorkflowProposal(BaseModel):
    id: str
    idempotency_key: str
    title: str
    action_type: Literal[
        "expense_approval",
        "it_provisioning",
        "onboarding_handoff",
        "security_escalation",
    ]
    target_system: str
    summary: str
    payload: dict[str, Any]
    status: Literal["pending_approval", "queued", "completed", "rejected"]
    attempts: int = 0
    created_at: str
    updated_at: str
    approved_by: Optional[str] = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=2, max_length=2000)
    role: Literal["admin", "analyst", "viewer"] = "admin"


class ChatResponse(BaseModel):
    reply: str
    citations: list[DocumentChunk]
    traces: list[TraceSpan]
    proposed_workflow: Optional[WorkflowProposal] = None
    latency_ms: int
    estimated_tokens: int
    mode: Literal["demo", "live"]


class EvalCaseResult(BaseModel):
    case_id: str
    query: str
    expected_doc_code: Optional[str]
    expected_tool: str
    passed: bool
    citation_hit: bool
    tool_hit: bool
    workflow_hit: bool
    latency_ms: int
    notes: str


class EvalSummary(BaseModel):
    total: int
    passed: int
    pass_rate: float
    citation_accuracy: float
    tool_accuracy: float
    p95_latency_ms: int
    ran_at: str
    results: list[EvalCaseResult]
