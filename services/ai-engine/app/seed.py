SEED_DOCUMENTS = [
    {
        "id": "doc-hb-01",
        "code": "HB-01",
        "title": "New-Hire Onboarding Checklist & Day-1 Setup",
        "category": "HR & Onboarding",
        "source": "company-handbook",
        "content": (
            "Section 1.1 Onboarding Journey: Every new hire completes a guided onboarding checklist "
            "across HR, IT, Security, Finance, Payroll, Engineering, Operations, and Team Orientation.\n\n"
            "Section 1.2 Automated Day-1 Setup Actions: Once a candidate signs their offer letter, "
            "OpsPilot drafts 4 automated onboarding actions for manager approval: (1) Provision corporate "
            "email, Slack, and GitHub access in IT, (2) Send equipment & home-office setup form, "
            "(3) Register payroll and benefits profile in Finance, and (4) Schedule Week-1 orientation.\n\n"
            "Section 1.3 Onboarding SLAs: HR handoff to IT must happen within 4 business hours of offer "
            "signing. Laptop and core account provisioning SLA is 24 hours. Any stalled onboarding "
            "request older than 48 hours triggers an automatic escalation."
        ),
    },
    {
        "id": "doc-hb-02",
        "code": "HB-02",
        "title": "Remote Work, PTO & Home-Office Expense Policy",
        "category": "People & Benefits",
        "source": "company-handbook",
        "content": (
            "Section 2.1 Home-Office Stipend: Every remote employee receives a $1,500 home-office "
            "equipment budget during their first year for a monitor, ergonomic chair, desk, or headset. "
            "Receipts must be submitted within 30 days of purchase.\n\n"
            "Section 2.2 Expense Approval Thresholds: Equipment expenses up to $500 are eligible for "
            "fast-track approval; purchases above $500 require explicit Manager or Finance Admin sign-off "
            "before reimbursement.\n\n"
            "Section 2.3 PTO & Human-in-the-Loop Rule: Employees get 20 paid vacation days per year "
            "(request 2 weeks ahead for trips over 5 days). AI assistants may draft expense or PTO "
            "requests, but all payouts and approvals require explicit human Admin confirmation."
        ),
    },
    {
        "id": "doc-hb-03",
        "code": "HB-03",
        "title": "IT Access, Security & Role Permissions (RBAC)",
        "category": "IT & Security",
        "source": "company-handbook",
        "content": (
            "Section 3.1 Role-Based Access Control (RBAC): OpsPilot enforces three roles: "
            "Admin (full access, workflow approvals, and AI quality tests), Member (upload handbook "
            "docs, ask AI, and request actions), and Viewer (read-only access to docs and metrics).\n\n"
            "Section 3.2 Software & GitHub Access SLA: Standard tools (Slack, GitHub, Figma, Linear, "
            "SSO) are provisioned within 24 hours after manager approval. Production cloud or database "
            "access requires MFA and Security review.\n\n"
            "Section 3.3 Safe Retries & Audit Log: Every automated IT or expense action carries a "
            "unique idempotency key so retries never create duplicate accounts or double payouts, and "
            "every AI tool trace is logged for 365 days."
        ),
    },
    {
        "id": "doc-hb-04",
        "code": "HB-04",
        "title": "Team Helpdesk KPIs & AI Quality Standards",
        "category": "Operations",
        "source": "company-handbook",
        "content": (
            "Section 4.1 Speed & UX Benchmarks: Internal web apps must keep visible content load "
            "times under 1.5 seconds (current baseline: 1.31s across 34 modules) and Lighthouse "
            "Performance scores of 90+.\n\n"
            "Section 4.2 AI Quality Gates: Before shipping prompt or search updates, the automated "
            "evaluation suite must pass at least 90% of golden test cases with p95 response latency "
            "under 2,500ms and zero invented policy citations.\n\n"
            "Section 4.3 Live Helpdesk Snapshot: Active employees using OpsPilot: 312; "
            "HR & IT requests automated this quarter: 486; Average ticket resolution time saved: 68%; "
            "Open IT/expense approvals: 3 (all within 24h SLA)."
        ),
    },
]

OPS_METRICS = {
    "active_employees": 312,
    "modules_monitored": 34,
    "visible_load_time_sec": 1.31,
    "lighthouse_performance": 96,
    "teams_connected": 8,
    "automated_day1_actions": 4,
    "open_approvals": 3,
    "pending_onboarding_cases": 11,
    "avg_ticket_time_saved_pct": 68,
}
