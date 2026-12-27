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
    "kpi", "metric", "metrics", "how many", "employees", "active employees",
    "load time", "lighthouse", "saved", "snapshot", "open approvals",
}
WORKFLOW_KEYWORDS = {
    "escalate", "create ticket", "trigger", "dispatch", "request github",
    "request slack", "provision ", "reimburse", "submit expense", "expense a ",
    "approve ", "schedule onboarding", "kick off onboarding",
}
INFO_QUESTION_PREFIXES = ("what ", "why ", "how ", "explain ", "can ai", "describe ", "list ")

GEMINI_TOOLS = [
    {
        "functionDeclarations": [
            {
                "name": "search_documents",
                "description": (
                    "Search the company Knowledge Base (handbook, onboarding checklist, remote/expense policy, "
                    "IT security/RBAC, and uploaded docs). Always call this first for any policy question."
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
                    "Retrieve live team helpdesk KPIs: active employees using OpsPilot, visible load time, "
                    "Lighthouse score, ticket resolution time saved, and open approvals."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "scope": {"type": "STRING", "description": "Metric scope, e.g. team_helpdesk"},
                    },
                },
            },
            {
                "name": "propose_workflow_action",
                "description": (
                    "Draft a safe human-in-the-loop action request (expense approval, IT provisioning, "
                    "onboarding handoff, or security escalation) waiting for Admin approval. Only call when "
                    "the user explicitly asks to request access, submit an expense, trigger onboarding, or create a ticket."
                ),
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        "action_type": {
                            "type": "STRING",
                            "enum": [
                                "expense_approval",
                                "it_provisioning",
                                "onboarding_handoff",
                                "security_escalation",
                            ],
                        },
                        "title": {"type": "STRING", "description": "Clear plain-English action title"},
                        "target_system": {"type": "STRING", "description": "Target team/system (e.g. IT Helpdesk, Finance)"},
                        "summary": {"type": "STRING", "description": "Short rationale citing relevant handbook section"},
                    },
                    "required": ["action_type", "title", "target_system", "summary"],
                },
            },
        ]
    }
]


def _system_instruction(role: str) -> str:
    return (
        "You are OpsPilot, a friendly, concise AI Company Handbook & IT/HR Helpdesk assistant.\n"
        f"The current user's role is '{role}' (admin = can approve actions, analyst = member who can request actions, viewer = read-only).\n"
        "Rules:\n"
        "1. Always call `search_documents` first for any handbook, PTO, expense, onboarding, IT access, or security question.\n"
        "2. Call `query_ops_metrics` when the user asks about team helpdesk KPIs or platform performance.\n"
        "3. Only call `propose_workflow_action` when the user explicitly asks to request IT access, submit an expense, kick off onboarding, or escalate an issue. Never execute actions silently.\n"
        "4. Cite handbook sections inline (e.g., [HB-02 · Section 2.1]).\n"
        "5. If `search_documents` finds no relevant policy and the question is not about live metrics, clearly say you could not find grounded information in the Knowledge Base and never make up company rules.\n"
        "6. Write in clear, plain English."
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
                        f"Called {len(fn_calls)} tool(s) ({step_tokens} tok)"
                        if fn_calls
                        else f"Generated cited answer ({step_tokens} tok)"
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
                                f"Found {len(hits)} matching handbook section(s)"
                                if hits
                                else "No matching handbook policy found"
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
                            input=args or {"scope": "team_helpdesk"},
                            output_summary=f"Loaded {len(OPS_METRICS)} live helpdesk metrics",
                            output_payload=OPS_METRICS,
                        )
                    )
                elif name == "propose_workflow_action":
                    tool_ms = max(5, int((time.perf_counter() - t_tool) * 1000))
                    if role not in {"admin", "analyst"}:
                        tool_out = {
                            "error": "RBAC_DENIED",
                            "message": "Viewer role is read-only (HB-03 §3.1). Switch to Member or Admin.",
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
                        action_type = args.get("action_type", "it_provisioning")
                        if action_type not in {
                            "expense_approval",
                            "it_provisioning",
                            "onboarding_handoff",
                            "security_escalation",
                        }:
                            action_type = "it_provisioning"
                        proposed_workflow = workflow_queue.propose(
                            title=str(args.get("title") or "Requested Team Action"),
                            action_type=action_type,
                            target_system=str(args.get("target_system") or "IT & People Ops"),
                            summary=str(args.get("summary") or "Drafted by OpsPilot — waiting for Admin approval."),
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
                                    f"Drafted {proposed_workflow.id} ({proposed_workflow.idempotency_key}) "
                                    "awaiting Admin approval"
                                ),
                                output_payload={
                                    "request_id": proposed_workflow.id,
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
        final_reply = "I completed the lookups but could not generate a summary. Please try again."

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
            output_summary=f"Found {len(hits)} matching handbook section(s)" if hits else "No matching handbook policy found",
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
                input={"scope": "team_helpdesk"},
                output_summary=f"Loaded {len(OPS_METRICS)} live helpdesk metrics",
                output_payload=OPS_METRICS,
            )
        )

    is_info_only = lower.strip().startswith(INFO_QUESTION_PREFIXES)
    wants_workflow = (not is_info_only) and any(k in lower for k in WORKFLOW_KEYWORDS)
    if wants_workflow and role in {"admin", "analyst"}:
        if "github" in lower or "slack" in lower or "provision" in lower or "access" in lower:
            proposed_workflow = workflow_queue.propose(
                title="Provision Slack & GitHub Access",
                action_type="it_provisioning",
                target_system="IT Helpdesk (Okta + GitHub Org)",
                summary="Standard Day-1 software access within 24h SLA (HB-03 §3.2). Waiting for Admin approval.",
                payload={"trigger": message[:80], "sla_hours": 24, "policy": "HB-03"},
            )
        elif "onboard" in lower or "offer" in lower:
            proposed_workflow = workflow_queue.propose(
                title="Kick Off 4 Automated Day-1 Onboarding Actions",
                action_type="onboarding_handoff",
                target_system="HR + IT + Finance + Team Orientation",
                summary="Drafted per HB-01 §1.2 to automate Day-1 setup across teams.",
                payload={"trigger": message[:80], "actions": 4, "policy": "HB-01"},
            )
        elif "expense" in lower or "reimburse" in lower or "monitor" in lower or "stipend" in lower:
            proposed_workflow = workflow_queue.propose(
                title="Submit Home-Office Equipment Reimbursement",
                action_type="expense_approval",
                target_system="Finance Reimbursement (Ramp)",
                summary="Eligible under the $1,500 Year-1 home-office stipend (HB-02 §2.1). Waiting for Admin approval.",
                payload={"trigger": message[:80], "policy": "HB-02"},
            )
        else:
            proposed_workflow = workflow_queue.propose(
                title="Create Security & IT Escalation Ticket",
                action_type="security_escalation",
                target_system="Security Desk (Jira + Slack #security-ops)",
                summary="Drafted with 24-hour resolution SLA. Requires explicit Admin approval.",
                payload={"trigger": message[:80], "severity": "HIGH", "policy": "HB-03"},
            )
        traces.append(
            TraceSpan(
                span_id=f"sp-{uuid.uuid4().hex[:8]}",
                tool_name="mcp.propose_workflow_action",
                status="success",
                duration_ms=21,
                input={"action_type": proposed_workflow.action_type, "role": role},
                output_summary=f"Drafted {proposed_workflow.id} ({proposed_workflow.idempotency_key}) awaiting approval",
                output_payload={
                    "request_id": proposed_workflow.id,
                    "idempotency_key": proposed_workflow.idempotency_key,
                    "status": proposed_workflow.status,
                },
            )
        )

    if not hits and not used_metrics:
        reply = (
            "I could not find grounded information in the Knowledge Base to answer that question. "
            "To avoid inventing company rules, please upload the relevant policy in **Knowledge Base** "
            "or ask about onboarding (HB-01), remote work & expenses (HB-02), IT access & RBAC (HB-03), "
            "or live helpdesk metrics (HB-04)."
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
                parts.append(f"Also noted in `[{sec_code} · {secondary.section}]`: {secondary.text}")
        if used_metrics:
            parts.append(
                f"**Live Helpdesk Snapshot:** {OPS_METRICS['active_employees']} active employees using OpsPilot, "
                f"{OPS_METRICS['visible_load_time_sec']}s load time across {OPS_METRICS['modules_monitored']} modules, "
                f"{OPS_METRICS['lighthouse_performance']}+ Lighthouse score, {OPS_METRICS['avg_ticket_time_saved_pct']}% ticket time saved, "
                f"and {OPS_METRICS['open_approvals']} open approvals."
            )
        if proposed_workflow:
            parts.append(
                f"**Approval Needed:** I drafted request `{proposed_workflow.id}` "
                f"(**{proposed_workflow.title}**, key `{proposed_workflow.idempotency_key}`). "
                "Review and click **Approve & Dispatch** below to run it."
            )
        elif wants_workflow and role == "viewer":
            parts.append(
                "**Read-Only Mode (HB-03 §3.1):** Your current role is `Viewer`. "
                "Switch to `Member` or `Admin` in the top bar to request or approve actions."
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
            return _run_demo_agent(message, role=role)
    return _run_demo_agent(message, role=role)
