"""Idempotent human-in-the-loop action approval queue."""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from app.models import WorkflowProposal


class WorkflowQueue:
    def __init__(self) -> None:
        self._items: dict[str, WorkflowProposal] = {}
        self._by_idempotency: dict[str, str] = {}
        self._counter = 0
        self._seed_initial()

    def _seed_initial(self) -> None:
        self.propose(
            title="Approve Home-Office Monitor Reimbursement ($450) — Sarah Chen",
            action_type="expense_approval",
            target_system="Finance Reimbursement (Ramp + Slack #people-ops)",
            summary="Within $1,500 Year-1 home-office stipend (HB-02 §2.1). Receipt verified; awaiting Admin approval.",
            payload={"employee": "Sarah Chen", "amount_usd": 450, "category": "monitor", "policy": "HB-02"},
        )
        completed = self.propose(
            title="Provision Slack, Email & GitHub Access — Alex Rivera",
            action_type="it_provisioning",
            target_system="IT Helpdesk (Okta + GitHub Org)",
            summary="New hire offer signed & manager cleared. Dispatched standard Day-1 tools within 24h SLA (HB-03 §3.2).",
            payload={"employee": "Alex Rivera", "tools": "Slack,GitHub,SSO", "sla_hours": 24, "policy": "HB-03"},
        )
        self.approve(completed.id, approved_by="ops-admin@opspilot.dev")

    def _make_key(self, action_type: str, target_system: str, payload: dict[str, Any]) -> str:
        raw = f"{action_type}:{target_system}:{sorted(payload.items())}"
        return f"idem_{hashlib.sha256(raw.encode('utf-8')).hexdigest()[:12]}"

    def propose(
        self,
        title: str,
        action_type: Literal[
            "expense_approval",
            "it_provisioning",
            "onboarding_handoff",
            "security_escalation",
        ],
        target_system: str,
        summary: str,
        payload: dict[str, Any],
    ) -> WorkflowProposal:
        idem_key = self._make_key(action_type, target_system, payload)
        if idem_key in self._by_idempotency:
            return self._items[self._by_idempotency[idem_key]]

        self._counter += 1
        now = datetime.now(timezone.utc).isoformat()
        wf_id = f"req-{self._counter:03d}"
        proposal = WorkflowProposal(
            id=wf_id,
            idempotency_key=idem_key,
            title=title,
            action_type=action_type,
            target_system=target_system,
            summary=summary,
            payload=payload,
            status="pending_approval",
            attempts=0,
            created_at=now,
            updated_at=now,
        )
        self._items[wf_id] = proposal
        self._by_idempotency[idem_key] = wf_id
        return proposal

    def list_workflows(self) -> list[WorkflowProposal]:
        return list(reversed(list(self._items.values())))

    def get(self, workflow_id: str) -> Optional[WorkflowProposal]:
        return self._items.get(workflow_id)

    def approve(self, workflow_id: str, approved_by: str) -> WorkflowProposal:
        wf = self._items.get(workflow_id)
        if not wf:
            raise KeyError(f"Workflow {workflow_id} not found")
        if wf.status == "completed":
            return wf
        now = datetime.now(timezone.utc).isoformat()
        updated = wf.model_copy(
            update={
                "status": "completed",
                "attempts": wf.attempts + 1,
                "approved_by": approved_by,
                "updated_at": now,
            }
        )
        self._items[workflow_id] = updated
        return updated

    def reject(self, workflow_id: str, rejected_by: str) -> WorkflowProposal:
        wf = self._items.get(workflow_id)
        if not wf:
            raise KeyError(f"Workflow {workflow_id} not found")
        now = datetime.now(timezone.utc).isoformat()
        updated = wf.model_copy(
            update={
                "status": "rejected",
                "approved_by": rejected_by,
                "updated_at": now,
            }
        )
        self._items[workflow_id] = updated
        return updated


workflow_queue = WorkflowQueue()
