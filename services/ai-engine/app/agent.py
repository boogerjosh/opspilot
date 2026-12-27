"""Agentic orchestrator with live Gemini function-calling + Zero-Key Demo Mode fallback."""

from __future__ import annotations

import time
import uuid
from typing import Any, Optional

import httpx

from app.config import settings
from app.models import ChatResponse, DocumentChunk, TraceSpan, WorkflowProposal
from app.queue import workflow_queue
from app.rag import rag_store
from app.seed import OPS_METRICS

METRIC_KEYWORDS = {
    "kpi", "metric", "metrics", "how many", "adviser", "advisers",
    "load time", "lighthouse", "saved", "snapshot", "open compliance",
}
WORKFLOW_KEYWORDS = {
    "escalate", "create ticket", "create a compliance ticket", "trigger",
    "dispatch", "provision it", "provision sso", "schedule",
}
INFO_QUESTION_PREFIXES = ("what ", "why ", "how ", "explain ", "can ai", "describe ", "list ")

GEMINI_TOOLS = [
    {
        "functionDeclarations": [
            {
                "name": "search_documents",
                "description": (
                    "Search OpsPilot's indexed financial-advisory SOPs and uploaded compliance policies. "
                    "Always call this first for policy, onboarding, KYC/AML, IT SLA, or RBAC questions."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "query": {"type": "STRING", "description": "Search query keywords"},
                        "top_k": {"type": "INTEGER", "description": "Number of chunks to return (1-5)"},
                    },
                    "required": ["query"],
                },
            },
            {
                "name": "query_ops_metrics",
                "description": (
                    "Retrieve live operational KPIs: active advisers, modules monitored, visible load time, "
                    "Lighthouse Performance score, onboarding functions connected, and open compliance escalations."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "scope": {"type": "STRING", "description": "Metric scope, e.g. quarterly_advisory_ops"},
                    },
                },
            },
            {
                "name": "propose_workflow_action",
                "description": (
                    "Draft a human-in-the-loop workflow action (compliance escalation, IT provisioning, "
                    "onboarding handoff, or audit report) awaiting explicit Admin approval. Only call when "
                    "the user explicitly asks to escalate, provision, trigger, dispatch, or create a ticket."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "action_type": {
                            "type": "STRING",
                            "enum": [
                                "compliance_escalation",
                                "it_provisioning",
                                "onboarding_handoff",
                                "audit_report",
                            ],
                        },
                        "title": {"type": "STRING", "description": "Concise action title"},
                        "target_system": {"type": "STRING", "description": "Target downstream system"},
                        "summary": {"type": "STRING", "description": "Short rationale citing relevant SOP"},
                    },
                    "required": ["action_type", "title", "target_system", "summary"],
                },
            },
        ]
    }
]


def _system_instruction(role: str) -> str:
    return (
        "You are OpsPilot, an enterprise financial-advisory operations and compliance AI assistant.\n"
        f"The current user's RBAC role is '{role}'.\n"
        "Rules:\n"
        "1. Always call `search_documents` before answering policy, onboarding, KYC, IT, or RBAC questions.\n"
        "2. Call `query_ops_metrics` when the user asks about live operational KPIs or benchmarks.\n"
        "3. Only call `propose_workflow_action` when the user explicitly requests an action (escalate, provision, trigger, create ticket). "
        "Never fabricate or silently execute external mutations.\n"
        "4. Cite retrieved policy chunks inline using their code and section (e.g., [SOP-01 · Section 1.2]).\n"
        "5. If `search_documents` returns no relevant chunks and the request is not about live ops metrics, "
        "respond clearly that you could not find grounded information in the indexed OpsPilot SOPs and do not invent policies.\n"
        "6. Keep responses concise, structured, and accurate."
    )


def _run_gemini_agent(message: str, role: str) -> ChatResponse:
    started = time.perf_counter()
    traces: list[TraceSpan] = []
    citations: list[DocumentChunk] = []
    seen_chunk_ids: set[str] = set()
    proposed_workflow: Optional[WorkflowProposal] = None
    total_tokens = 0

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    )

    contents: list[dict[str, Any]] = [{"role": "user", "parts": [{"text": message}]}]
    final_reply = ""

    with httpx.Client(timeout=22.0) as client:
        for step in range(4):
            t_llm = time.perf_counter()
            body = {
                "systemInstruction": {"parts": [{"text": _system_instruction(role)}]},
                "contents": contents,
                "tools": GEMINI_TOOLS,
                "generationConfig": {"temperature": 0.2},
            }
            resp = client.post(url, json=body)
            resp.raise_for_status()
            data = resp.json()
            llm_ms = max(1, int((time.perf_counter() - t_llm) * 1000))

            usage = data.get("usageMetadata", {})
            step_tokens = int(usage.get("totalTokenCount", 0))
            total_tokens += step_tokens

            candidates = data.get("candidates") or []
            if not candidates:
                break
            model_content = candidates[0].get("content", {})
            parts = model_content.get("parts") or []
            contents.append({"role": "model", "parts": parts})

            fn_calls = [p["functionCall"] for p in parts if "functionCall" in p]
            text_parts = [p["text"] for p in parts if "text" in p and p["text"].strip()]

            traces.append(
                TraceSpan(
                    span_id=f"sp-{uuid.uuid4().hex[:8]}",
                    tool_name=f"llm.{settings.gemini_model}",
                    status="success",
                    duration_ms=llm_ms,
                    input={"step": step + 1, "role": role},
                    output_summary=(
                        f"Requested {len(fn_calls)} MCP tool call(s) ({step_tokens} tok)"
                        if fn_calls
                        else f"Generated grounded response ({step_tokens} tok)"
                    ),
                    output_payload={
                        "model": settings.gemini_model,
                        "tool_calls": [fc.get("name") for fc in fn_calls],
                        "usage": usage,
                    },
                )
            )

            if not fn_calls:
                final_reply = "\n\n".join(text_parts).strip()
                break

            fn_response_parts: list[dict[str, Any]] = []
            for fc in fn_calls:
                name = fc.get("name", "")
                args = fc.get("args") or {}
                t_tool = time.perf_counter()

                if name == "search_documents":
                    q = str(args.get("query") or message)
                    top_k = int(args.get("top_k") or 3)
                    hits = rag_store.search(q, top_k=min(max(top_k, 1), 5))
                    for h in hits:
                        if h.chunk_id not in seen_chunk_ids:
                            seen_chunk_ids.add(h.chunk_id)
                            citations.append(h)
                    tool_ms = max(5, int((time.perf_counter() - t_tool) * 1000))
                    tool_out: dict[str, Any] = {
                        "count": len(hits),
                        "chunks": [h.model_dump() for h in hits],
                    }
                    traces.append(
                        TraceSpan(
                            span_id=f"sp-{uuid.uuid4().hex[:8]}",
                            tool_name="mcp.search_documents",
                            status="success",
                            duration_ms=tool_ms,
                            input={"query": q, "top_k": top_k},
                            output_summary=(
                                f"Retrieved {len(hits)} grounded chunks"
                                if hits
                                else "No policy chunks above threshold"
                            ),
                            output_payload={
                                "hits": [
                                    {"chunk_id": h.chunk_id, "score": h.score, "section": h.section}
                                    for h in hits
                                ]
                            },
                        )
                    )
                elif name == "query_ops_metrics":
                    tool_ms = max(3, int((time.perf_counter() - t_tool) * 1000))
                    tool_out = {"metrics": OPS_METRICS}
                    traces.append(
                        TraceSpan(
                            span_id=f"sp-{uuid.uuid4().hex[:8]}",
                            tool_name="mcp.query_ops_metrics",
                            status="success",
                            duration_ms=tool_ms,
                            input=args or {"scope": "quarterly_advisory_ops"},
                            output_summary=f"Loaded {len(OPS_METRICS)} live operational KPIs",
                            output_payload=OPS_METRICS,
                        )
                    )
                elif name == "propose_workflow_action":
                    tool_ms = max(5, int((time.perf_counter() - t_tool) * 1000))
                    if role not in {"admin", "analyst"}:
                        tool_out = {
                            "error": "RBAC_DENIED",
                            "message": "Viewer role is read-only per SOP-03 §3.1. Switch to Analyst or Admin.",
                        }
                        traces.append(
                            TraceSpan(
                                span_id=f"sp-{uuid.uuid4().hex[:8]}",
                                tool_name="mcp.propose_workflow_action",
                                status="error",
                                duration_ms=tool_ms,
                                input=args,
                                output_summary="Blocked by RBAC (Viewer is read-only)",
                                output_payload=tool_out,
                            )
                        )
                    else:
                        action_type = args.get("action_type", "compliance_escalation")
                        if action_type not in {
                            "compliance_escalation",
                            "it_provisioning",
                            "onboarding_handoff",
                            "audit_report",
                        }:
                            action_type = "compliance_escalation"
                        proposed_workflow = workflow_queue.propose(
                            title=str(args.get("title") or "Proposed Operations Action"),
                            action_type=action_type,
                            target_system=str(args.get("target_system") or "Operations Desk"),
                            summary=str(args.get("summary") or "Drafted by OpsPilot agent awaiting Admin approval."),
                            payload={"trigger": message[:80], "proposed_by": settings.gemini_model},
                        )
                        tool_out = proposed_workflow.model_dump()
                        traces.append(
                            TraceSpan(
                                span_id=f"sp-{uuid.uuid4().hex[:8]}",
                                tool_name="mcp.propose_workflow_action",
                                status="success",
                                duration_ms=tool_ms,
                                input=args,
                                output_summary=(
                                    f"Queued {proposed_workflow.id} ({proposed_workflow.idempotency_key}) "
                                    "awaiting approval"
                                ),
                                output_payload={
                                    "workflow_id": proposed_workflow.id,
                                    "idempotency_key": proposed_workflow.idempotency_key,
                                    "status": proposed_workflow.status,
                                },
                            )
                        )
                else:
                    tool_out = {"error": f"Unknown tool: {name}"}

                fn_response_parts.append(
                    {
                        "functionResponse": {
                            "name": name,
                            "response": tool_out,
                        }
                    }
                )

            contents.append({"role": "user", "parts": fn_response_parts})

    if not final_reply:
        final_reply = "I completed the tool lookups but did not receive a final text summary. Please try again."

    total_ms = max(50, int((time.perf_counter() - started) * 1000))
    return ChatResponse(
        reply=final_reply,
        citations=citations,
        traces=traces,
        proposed_workflow=proposed_workflow,
        latency_ms=total_ms,
        estimated_tokens=total_tokens or max(90, int((len(message.split()) + len(final_reply.split())) * 1.4)),
        mode="live",
    )


def _run_demo_agent(message: str, role: str) -> ChatResponse:
    started = time.perf_counter()
    lower = message.lower()
    traces: list[TraceSpan] = []
    citations: list[DocumentChunk] = []
    proposed_workflow: Optional[WorkflowProposal] = None

    t0 = time.perf_counter()
    hits = rag_store.search(message, top_k=3)
    search_ms = max(12, int((time.perf_counter() - t0) * 1000) + 18)
    citations = hits
    traces.append(
        TraceSpan(
            span_id=f"sp-{uuid.uuid4().hex[:8]}",
            tool_name="mcp.search_documents",
            status="success",
            duration_ms=search_ms,
            input={"query": message, "top_k": 3},
            output_summary=f"Retrieved {len(hits)} grounded chunks" if hits else "No policy chunks above threshold",
            output_payload={
                "hits": [{"chunk_id": h.chunk_id, "score": h.score, "section": h.section} for h in hits]
            },
        )
    )

    used_metrics = any(k in lower for k in METRIC_KEYWORDS)
    if used_metrics:
        traces.append(
            TraceSpan(
                span_id=f"sp-{uuid.uuid4().hex[:8]}",
                tool_name="mcp.query_ops_metrics",
                status="success",
                duration_ms=14,
                input={"scope": "quarterly_advisory_ops"},
                output_summary=f"Loaded {len(OPS_METRICS)} live operational KPIs",
                output_payload=OPS_METRICS,
            )
        )

    is_info_only = lower.strip().startswith(INFO_QUESTION_PREFIXES)
    wants_workflow = (not is_info_only) and any(k in lower for k in WORKFLOW_KEYWORDS)
    if wants_workflow and role in {"admin", "analyst"}:
        if "provision" in lower or "access" in lower or "it" in lower:
            proposed_workflow = workflow_queue.propose(
                title="Provision IT SSO & Portal Access",
                action_type="it_provisioning",
                target_system="IT Provisioning API (Okta + Advisory Portal)",
                summary="Proposed per SOP-03 §3.2 (24h SLA, idempotent provisioning key).",
                payload={"trigger": message[:80], "sla_hours": 24, "policy": "SOP-03"},
            )
        elif "onboard" in lower or "agreement" in lower:
            proposed_workflow = workflow_queue.propose(
                title="Trigger 4 Post-Agreement Onboarding Actions",
                action_type="onboarding_handoff",
                target_system="IT + Compliance + Finance ERP + Operations",
                summary="Proposed per SOP-01 §1.2 to eliminate manual handoffs across 8 business functions.",
                payload={"trigger": message[:80], "actions": 4, "policy": "SOP-01"},
            )
        else:
            proposed_workflow = workflow_queue.propose(
                title="Create HIGH-Severity Compliance Escalation",
                action_type="compliance_escalation",
                target_system="Compliance Desk (Jira + Slack #compliance-alerts)",
                summary="Proposed per SOP-02 §2.2 with 24-hour resolution SLA. Requires Admin approval.",
                payload={"trigger": message[:80], "severity": "HIGH", "sla_hours": 24, "policy": "SOP-02"},
            )
        traces.append(
            TraceSpan(
                span_id=f"sp-{uuid.uuid4().hex[:8]}",
                tool_name="mcp.propose_workflow_action",
                status="success",
                duration_ms=21,
                input={"action_type": proposed_workflow.action_type, "role": role},
                output_summary=f"Queued {proposed_workflow.id} ({proposed_workflow.idempotency_key}) awaiting approval",
                output_payload={
                    "workflow_id": proposed_workflow.id,
                    "idempotency_key": proposed_workflow.idempotency_key,
                    "status": proposed_workflow.status,
                },
            )
        )

    if not hits and not used_metrics:
        reply = (
            "I could not find grounded information in the indexed OpsPilot SOPs or operational "
            "metrics to answer that request. To avoid fabricating policy details, please upload "
            "the relevant SOP document in **Documents** or ask about adviser onboarding (SOP-01), "
            "KYC/AML compliance (SOP-02), IT/RBAC SLAs (SOP-03), or operational KPIs (SOP-04)."
        )
    else:
        parts: list[str] = []
        if hits:
            lead = hits[0]
            code = lead.chunk_id.split("-c")[0]
            parts.append(f"Based on **{lead.doc_title}** (`[{code} · {lead.section}]`), {lead.text}")
            if len(hits) > 1:
                secondary = hits[1]
                sec_code = secondary.chunk_id.split("-c")[0]
                parts.append(f"Additionally, `[{sec_code} · {secondary.section}]` specifies: {secondary.text}")
        if used_metrics:
            parts.append(
                f"**Live Ops Snapshot:** {OPS_METRICS['active_advisers']} active advisers using AI assistant, "
                f"{OPS_METRICS['visible_load_time_sec']}s visible load time across {OPS_METRICS['modules_monitored']} modules, "
                f"{OPS_METRICS['lighthouse_performance']}+ Lighthouse score, {OPS_METRICS['avg_handoff_time_saved_pct']}% handoff time saved, "
                f"and {OPS_METRICS['open_compliance_escalations']} open compliance escalations."
            )
        if proposed_workflow:
            parts.append(
                f"**Human-in-the-Loop Action Proposed:** I drafted workflow `{proposed_workflow.id}` "
                f"(**{proposed_workflow.title}**, key `{proposed_workflow.idempotency_key}`). "
                "Per **SOP-02 §2.3**, review and click **Approve & Dispatch** before any external action runs."
            )
        elif wants_workflow and role == "viewer":
            parts.append(
                "**RBAC Notice (SOP-03 §3.1):** Your current role is `Viewer` (read-only). "
                "Switch to `Analyst` or `Admin` in the top command bar to propose or approve workflow actions."
            )
        reply = "\n\n".join(parts)

    total_ms = max(45, int((time.perf_counter() - started) * 1000) + 40)
    est_tokens = max(90, int((len(message.split()) + len(reply.split())) * 1.45))
    return ChatResponse(
        reply=reply,
        citations=citations,
        traces=traces,
        proposed_workflow=proposed_workflow,
        latency_ms=total_ms,
        estimated_tokens=est_tokens,
        mode="demo",
    )


def run_agent(message: str, role: str = "admin", force_demo: bool = False) -> ChatResponse:
    use_live_gemini = (
        not force_demo
        and not settings.opspilot_demo_mode
        and bool(settings.gemini_api_key.strip())
    )
    if use_live_gemini:
        try:
            return _run_gemini_agent(message, role=role)
        except Exception:
            # Graceful fallback so UI/tests never crash on transient rate limits
            return _run_demo_agent(message, role=role)
    return _run_demo_agent(message, role=role)
