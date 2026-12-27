SEED_DOCUMENTS = [
    {
        "id": "doc-sop-01",
        "code": "SOP-01",
        "title": "Adviser Onboarding & Post-Agreement Automation SOP",
        "category": "Onboarding",
        "source": "seeded-policy",
        "content": (
            "Section 1.1 Scope: All newly contracted financial advisers must complete a structured "
            "8-function onboarding journey spanning Recruitment, Compliance, Licensing, IT Provisioning, "
            "Finance, Operations, Marketing, and Training.\n\n"
            "Section 1.2 Automated Post-Agreement Actions: Once an adviser signs the representative "
            "agreement, OpsPilot triggers 4 automated post-agreement actions upon manager approval: "
            "(1) Create IAM & SSO account ticket in IT Provisioning, (2) Dispatch KYC & MAS/regulatory "
            "verification packet to Compliance, (3) Register commission profile in Finance ERP, and "
            "(4) Schedule mandatory onboarding orientation in Operations.\n\n"
            "Section 1.3 SLA Targets: Recruitment handoff to Compliance must occur within 4 business "
            "hours of agreement signing. Full IT account provisioning SLA is 24 hours. Any onboarding "
            "case stalled longer than 48 hours must trigger an automated escalation workflow."
        ),
    },
    {
        "id": "doc-sop-02",
        "code": "SOP-02",
        "title": "KYC, AML & Compliance Escalation Policy",
        "category": "Compliance",
        "source": "seeded-policy",
        "content": (
            "Section 2.1 KYC Verification: Every client and newly onboarded adviser requires verified "
            "government ID, proof of residence dated within 90 days, and sanctions/PEP screening prior "
            "to account activation.\n\n"
            "Section 2.2 Missing Documentation Protocol: If mandatory KYC documents are incomplete or "
            "expired, onboarding must be placed on compliance hold and a compliance escalation ticket "
            "must be created with severity HIGH and a 24-hour resolution SLA.\n\n"
            "Section 2.3 Human-in-the-Loop Mandate: AI agents may draft compliance escalations and "
            "summarize missing items, but all external notifications and status holds require explicit "
            "human Admin or Compliance Officer approval before execution."
        ),
    },
    {
        "id": "doc-sop-03",
        "code": "SOP-03",
        "title": "IT Provisioning, RBAC & Access Control Standards",
        "category": "IT & Security",
        "source": "seeded-policy",
        "content": (
            "Section 3.1 Role-Based Access Control (RBAC): OpsPilot enforces three roles: "
            "Admin (full read, write, workflow approval, and eval execution), Analyst (document upload, "
            "RAG queries, and workflow proposal), and Viewer (read-only access to approved insights "
            "and metrics).\n\n"
            "Section 3.2 Provisioning SLA: Standard laptop, corporate email, and CRM/advisory portal "
            "access must be provisioned within 1 business day (24 hours) after Compliance clearance. "
            "Privileged admin elevation requires MFA and quarterly access review.\n\n"
            "Section 3.3 Idempotency & Audit Trail: Every automated IT provisioning job must carry a "
            "deterministic idempotency key to prevent duplicate accounts during network retries, and "
            "every execution span must be logged for 365 days."
        ),
    },
    {
        "id": "doc-sop-04",
        "code": "SOP-04",
        "title": "Advisory Operations KPIs & Performance Benchmarks",
        "category": "Operations",
        "source": "seeded-policy",
        "content": (
            "Section 4.1 Platform Benchmarks: Internal advisory platforms must maintain visible "
            "content load times under 1.5 seconds (current baseline: 1.31s across 30+ modules) and "
            "Lighthouse Performance scores of 90+ on public web properties.\n\n"
            "Section 4.2 AI Assistant Quality Gates: Before deploying prompt or retrieval updates, "
            "the automated evaluation suite must pass at least 90% of golden test cases with p95 "
            "response latency below 2,500ms and zero fabricated policy citations.\n\n"
            "Section 4.3 Quarterly Metrics Snapshot: Active advisers using AI assistant: 312; "
            "Onboarding handoffs automated per quarter: 486; Average manual handoff time saved: "
            "68%; Open compliance escalations: 3 (all within 24h SLA)."
        ),
    },
]

OPS_METRICS = {
    "active_advisers": 312,
    "modules_monitored": 34,
    "visible_load_time_sec": 1.31,
    "lighthouse_performance": 96,
    "onboarding_functions_connected": 8,
    "automated_post_agreement_actions": 4,
    "open_compliance_escalations": 3,
    "pending_onboarding_cases": 11,
    "avg_handoff_time_saved_pct": 68,
}
