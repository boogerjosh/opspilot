# OpsPilot — AI Company Handbook & IT/HR Helpdesk

[![Live Demo](https://img.shields.io/badge/Live%20Demo-opspilot--cyan.vercel.app-4f46e5?style=flat&logo=vercel)](https://opspilot-cyan.vercel.app)
[![CI](https://github.com/boogerjosh/opspilot/actions/workflows/ci.yml/badge.svg)](https://github.com/boogerjosh/opspilot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](./LICENSE)

> **Live Demo:** https://opspilot-cyan.vercel.app — Click **Try 1-Click Demo** to see live Gemini function calling, handbook citations, MCP tool traces, and human-in-the-loop approvals!

**OpsPilot** is an open-source **AI Company Handbook & IT/HR Helpdesk** built with **Next.js 15 (TypeScript)**, **Python FastAPI**, **Live Gemini Function Calling**, a standards-compliant **Model Context Protocol (MCP) Server**, **PostgreSQL (`pgvector`)**, **Redis**, and an **Automated 12-Case AI Quality Eval Suite**.

### What It Does in 3 Simple Steps
1. **Upload Company Docs (`/documents`):** Add handbooks, PTO/expense rules, or IT onboarding guides to a searchable Knowledge Base.
2. **Ask AI with Verified Citations (`/`):** Employees ask plain-English questions (e.g., *"Can I expense a $450 monitor and request GitHub access?"*). The AI answers with clickable policy citations, logs live LLM & MCP tool traces, and refuses to guess when a rule isn't in your docs.
3. **Approve Actions Safely (`/workflows`):** When an action is requested (IT access, expense reimbursement, Day-1 onboarding), the AI drafts an idempotent approval card—nothing executes until an **Admin** clicks **Approve & Dispatch**.

---

## Architecture

```mermaid
flowchart LR
  U["Employee (Admin / Member / Viewer)"] --> W["Next.js 15 Web App (TS, Tailwind v4, TanStack Query, Zustand)"]
  W --> API["Next.js API Proxy / Zero-Key Fallback"]
  API --> PY["Python FastAPI AI Engine (Gemini Function Calling, Hybrid RAG, Eval Suite)"]
  PY --> PG["PostgreSQL 16 + pgvector"]
  PY --> RD["Redis 7 Idempotent Action Queue"]
  MCP["@opspilot/mcp-server (Stdio MCP Tools)"] -. "Claude Desktop / Cursor / Agents" .-> PY
  PY --> OBS["Live Trace Spans + 12-Case CI Quality Gate"]
```

---

## Highlights for Engineering Reviewers

- **Live LLM Tool Calling + Zero-Key Demo Fallback:** Supports live **Gemini (`gemini-3.5-flash-lite`)** multi-turn function calling via `GEMINI_API_KEY`, and automatically falls back to deterministic Zero-Key Demo Mode when no key is configured (so recruiters and CI run cleanly in 60 seconds).
- **AI Quality Tests & Observability (`/evals` & CI Gate):** 12-case golden dataset measuring citation precision, MCP tool routing accuracy, out-of-scope hallucination refusal, and p95 latency—enforced as a `>= 90%` GitHub Actions CI gate.
- **Human-in-the-Loop Safety & RBAC (`/workflows`):** Role switcher (`Admin` / `Member` / `Viewer`) plus deterministic `idempotency_key` deduplication so network retries never create duplicate IT accounts or double reimbursements.
- **Living Design System (`/design-system` & [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)):** Linear/Vercel-inspired 2-layer CSS token architecture (Slate neutrals + Electric Indigo, full Light/Dark mode parity, WCAG 2.1 AA contrast, CVA primitives, and AI domain components).
- **Standalone MCP Server (`packages/mcp-server`):** Real `@modelcontextprotocol/sdk` server exposing `search_documents`, `query_ops_metrics`, `propose_workflow_action`, and `list_pending_workflows` over stdio.

---

## Quick Start

### Local Development (60 seconds)

```bash
pnpm install
pnpm dev
# Open http://localhost:3000 and click "Try 1-Click Demo"
```

### Enable Live Gemini AI (Optional)

```bash
cd services/ai-engine
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Add GEMINI_API_KEY=... and OPSPILOT_DEMO_MODE=false to services/ai-engine/.env
uvicorn app.main:app --reload --port 8000
```

### Full Stack with Docker Compose (`Postgres + pgvector + Redis + FastAPI + Next.js`)

```bash
cp .env.example .env
docker compose up --build
```

---

## Testing & AI Eval Gates

```bash
pnpm typecheck                                                      # TypeScript check (Web + MCP)
pnpm test                                                           # MCP Server + Jest React/RBAC tests
pnpm build                                                          # Production Next.js build
cd services/ai-engine && pytest -v                                  # FastAPI API & idempotency tests
cd services/ai-engine && python3 evals/run_evals.py --min-pass-rate 0.90  # 12-case AI quality gate
```

---

## Author

**Josua Simatupang** — Frontend & Full-Stack Software Engineer  
[LinkedIn](https://www.linkedin.com/in/josuasimatupang) · [GitHub](https://github.com/boogerjosh)
