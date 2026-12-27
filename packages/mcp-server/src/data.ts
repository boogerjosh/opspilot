export interface SopDocument {
  code: string;
  title: string;
  category: string;
  section: string;
  text: string;
}

export const SOP_CHUNKS: SopDocument[] = [
  {
    code: "SOP-01",
    title: "Adviser Onboarding & Post-Agreement Automation SOP",
    category: "Onboarding",
    section: "Section 1.2 Automated Post-Agreement Actions",
    text: "Once an adviser signs the representative agreement, OpsPilot triggers 4 automated post-agreement actions upon manager approval: (1) IT IAM/SSO ticket, (2) KYC packet to Compliance, (3) Finance ERP commission profile, and (4) Operations orientation.",
  },
  {
    code: "SOP-01",
    title: "Adviser Onboarding & Post-Agreement Automation SOP",
    category: "Onboarding",
    section: "Section 1.3 SLA Targets",
    text: "Recruitment handoff to Compliance SLA is 4 business hours; IT account provisioning SLA is 24 hours; onboarding cases stalled over 48 hours must trigger automated escalation.",
  },
  {
    code: "SOP-02",
    title: "KYC, AML & Compliance Escalation Policy",
    category: "Compliance",
    section: "Section 2.2 Missing Documentation Protocol",
    text: "Incomplete or expired KYC documents (>90-day proof of residence) place onboarding on compliance hold and require a HIGH severity escalation ticket with 24-hour resolution SLA.",
  },
  {
    code: "SOP-03",
    title: "IT Provisioning, RBAC & Access Control Standards",
    category: "IT & Security",
    section: "Section 3.3 Idempotency & Audit Trail",
    text: "Every automated IT provisioning job must carry a deterministic idempotency key to prevent duplicate accounts during retries, and execution spans are retained for 365 days.",
  },
  {
    code: "SOP-04",
    title: "Advisory Operations KPIs & Performance Benchmarks",
    category: "Operations",
    section: "Section 4.1 Platform Benchmarks",
    text: "Internal advisory platforms maintain visible content load times under 1.5s (baseline: 1.31s across 30+ modules) and Lighthouse Performance scores of 90+.",
  },
];

export const OPS_METRICS = {
  activeAdvisers: 312,
  modulesMonitored: 34,
  visibleLoadTimeSec: 1.31,
  lighthousePerformance: 96,
  onboardingFunctionsConnected: 8,
  automatedPostAgreementActions: 4,
  openComplianceEscalations: 3,
  avgHandoffTimeSavedPct: 68,
};
