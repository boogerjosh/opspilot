export interface HandbookChunk {
  code: string;
  title: string;
  category: string;
  section: string;
  text: string;
}

export const HANDBOOK_CHUNKS: HandbookChunk[] = [
  {
    code: "HB-01",
    title: "New-Hire Onboarding Checklist & Day-1 Setup",
    category: "HR & Onboarding",
    section: "Section 1.2 Automated Day-1 Setup Actions",
    text: "Once a candidate signs their offer letter, OpsPilot drafts 4 automated Day-1 actions for manager approval: (1) Provision email, Slack, and GitHub in IT, (2) Send equipment form, (3) Register payroll in Finance, and (4) Schedule Week-1 orientation.",
  },
  {
    code: "HB-01",
    title: "New-Hire Onboarding Checklist & Day-1 Setup",
    category: "HR & Onboarding",
    section: "Section 1.3 Onboarding SLAs",
    text: "HR handoff to IT SLA is 4 business hours; laptop and account provisioning SLA is 24 hours; stalled requests over 48 hours trigger automatic escalation.",
  },
  {
    code: "HB-02",
    title: "Remote Work, PTO & Home-Office Expense Policy",
    category: "People & Benefits",
    section: "Section 2.1 Home-Office Stipend",
    text: "Every remote employee receives a $1,500 Year-1 home-office equipment budget for a monitor, ergonomic chair, desk, or headset. Receipts must be submitted within 30 days.",
  },
  {
    code: "HB-03",
    title: "IT Access, Security & Role Permissions (RBAC)",
    category: "IT & Security",
    section: "Section 3.3 Safe Retries & Audit Log",
    text: "Every automated IT or expense action carries a unique idempotency key so retries never create duplicate accounts or double payouts, and every AI trace is logged for 365 days.",
  },
  {
    code: "HB-04",
    title: "Team Helpdesk KPIs & AI Quality Standards",
    category: "Operations",
    section: "Section 4.1 Speed & UX Benchmarks",
    text: "Internal web apps maintain visible content load times under 1.5s (baseline: 1.31s across 34 modules) and Lighthouse Performance scores of 90+.",
  },
];

export const OPS_METRICS = {
  activeEmployees: 312,
  modulesMonitored: 34,
  visibleLoadTimeSec: 1.31,
  lighthousePerformance: 96,
  teamsConnected: 8,
  automatedDay1Actions: 4,
  openApprovals: 3,
  avgTicketTimeSavedPct: 68,
};
