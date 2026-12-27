from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.agent import run_agent
from app.models import ChatRequest, ChatResponse, DocumentCreate, DocumentRecord, EvalSummary, WorkflowProposal
from app.queue import workflow_queue
from app.rag import rag_store
from app.seed import OPS_METRICS
from evals.run_evals import execute_evals

app = FastAPI(
    title="OpsPilot AI & RAG Engine",
    version="1.0.0",
    description="Hybrid RAG, MCP-aligned tool orchestration, idempotent workflow queue, and automated LLM evals.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "opspilot-ai-engine"}


@app.get("/api/metrics")
def get_metrics() -> dict:
    return OPS_METRICS


@app.get("/api/documents", response_model=list[DocumentRecord])
def list_documents() -> list[DocumentRecord]:
    return rag_store.list_documents()


@app.post("/api/documents", response_model=DocumentRecord, status_code=201)
def ingest_document(payload: DocumentCreate) -> DocumentRecord:
    return rag_store.ingest_document(payload)


@app.post("/api/chat", response_model=ChatResponse)
def chat(payload: ChatRequest) -> ChatResponse:
    return run_agent(payload.message, role=payload.role)


@app.get("/api/workflows", response_model=list[WorkflowProposal])
def list_workflows() -> list[WorkflowProposal]:
    return workflow_queue.list_workflows()


@app.post("/api/workflows/{workflow_id}/approve", response_model=WorkflowProposal)
def approve_workflow(workflow_id: str, approved_by: str = "ops-admin@opspilot.dev") -> WorkflowProposal:
    try:
        return workflow_queue.approve(workflow_id, approved_by=approved_by)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/workflows/{workflow_id}/reject", response_model=WorkflowProposal)
def reject_workflow(workflow_id: str, rejected_by: str = "ops-admin@opspilot.dev") -> WorkflowProposal:
    try:
        return workflow_queue.reject(workflow_id, rejected_by=rejected_by)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/evals", response_model=EvalSummary)
@app.post("/api/evals/run", response_model=EvalSummary)
def run_eval_suite() -> EvalSummary:
    return execute_evals()
