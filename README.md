# OpsPilot — Agentic Operations & Compliance Copilot

[![CI](https://github.com/boogerjosh/opspilot/actions/workflows/ci.yml/badge.svg)](https://github.com/boogerjosh/opspilot/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](./LICENSE)

**OpsPilot** is an open-source, full-stack **Agentic Operations & Compliance Copilot** built with **Next.js (TypeScript)**, **Python FastAPI**, a standards-compliant **Model Context Protocol (MCP) Server**, **PostgreSQL (`pgvector`)**, **Redis**, and an **Automated LLM Evaluation & Observability Suite**.

Designed for regulated financial-advisory and enterprise operations teams, OpsPilot enables staff to ingest SOPs, query business insights with inline grounded citations, inspect live MCP tool execution traces, and dispatch **human-in-the-loop workflow automations** guarded by RBAC and deterministic idempotency keys.

---

## Architecture

```mermaid
flowchart LR
  U["User (Admin / Analyst / Viewer)"] --> W["Next.js 15 Web App (TS, Tailwind v4, TanStack Query, Zustand)"]
  W --> API["Next.js API Proxy / Edge Fallback"]
  API --> PY["Python FastAPI AI Engine (Pydantic v2, Hybrid RAG, Eval Suite)"]
  PY --> PG["PostgreSQL 16 + pgvector"]
  PY --> RD["Redis 7 Idempotent Workflow Queue"]
  MCP["@opspilot/mcp-server (Stdio MCP Tools)"] -. "Claude Desktop / Cursor / Agents" .-> PY
  PY --> OBS["Trace Spans + 12-Case Automated LLM Eval Gate"]
```

---

## Key Capabilities

- **Agentic Copilot + Live Trace Inspector (`/`):** Grounded hybrid RAG answers with clickable inline `CitationChip` pills, collapsible MCP tool span cards (`mcp.search_documents`, `mcp.query_ops_metrics`, `mcp.propose_workflow_action`), latency (`ms`), and token telemetry.
- **Document Ingestion & Vector Index (`/documents`):** Ingest new Markdown/text SOPs into section-aware chunks immediately searchable by the agent.
- **Human-in-the-Loop Workflow Queue (`/workflows`):** Agents never mutate external systems silently—every compliance escalation, onboarding handoff, or IT provisioning request is drafted with a deterministic `idempotency_key` and gated by **RBAC (`Admin` / `Analyst` / `Viewer`)**.
- **Automated LLM Evals & Observability (`/evals` & CI Gate):** 12-case golden dataset testing citation precision, MCP tool routing accuracy, workflow proposal gating, out-of-scope refusal, and p95 latency (`< 2,500ms`) with a `>= 90%` CI regression gate.
- **Living Design System (`/design-system` & [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)):** Linear/Vercel-inspired 2-layer CSS token system (Slate neutrals + Electric Indigo, full Light & Dark mode, WCAG 2.1 AA contrast, CVA primitives, and AI domain components).
- **Standalone MCP Server (`packages/mcp-server`):** Real `@modelcontextprotocol/sdk` server exposing OpsPilot tools to external MCP clients over stdio.

---

## Engineering Trade-Offs

1. **`pgvector` inside PostgreSQL over a separate vector DB:** Keeps policy metadata, RBAC, audit logs, and embeddings transactional in one store with zero dual-write drift.
2. **Deterministic Idempotency Keys on Workflow Proposals:** Guarantees that network retries or duplicate agent calls never double-provision IT accounts or double-page Compliance.
3. **Human-in-the-Loop Approval Gate:** Separates read-only MCP retrieval from mutating actions—AI proposes structured payloads, Admins approve execution.
4. **Zero-Key Demo Mode + Live Provider Hooks:** Runs deterministically out of the box without API keys (for instant recruiter evaluation and deterministic CI evals), while supporting `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` via `.env`.
5. **Two-Layer Semantic CSS Tokens:** Decouples component code from raw color scales, making Light/Dark mode parity and WCAG AA audits trivial to maintain.

---

## Quick Start

### Option 1: Local Development (Zero-Key Demo Mode — 60 seconds)

```bash
# 1. Install TypeScript workspace dependencies
pnpm install

# 2. Run the Next.js web app (http://localhost:3000)
pnpm dev
```

*(Optional) Run the Python FastAPI AI Engine alongside Next.js:*
```bash
cd services/ai-engine
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Option 2: Full Stack with Docker Compose (`Postgres + pgvector + Redis + FastAPI + Next.js`)

```bash
cp .env.example .env
docker compose up --build
```

---

## Testing & Eval Gates

```bash
# TypeScript typecheck (Web + MCP Server)
pnpm typecheck

# Unit tests (MCP Server + Jest React UI & RBAC tests)
pnpm test

# Production build
pnpm build

# Python FastAPI pytest suite
cd services/ai-engine && pytest -v

# Automated 12-case LLM Eval Regression Gate (>= 90% threshold)
cd services/ai-engine && python3 evals/run_evals.py --min-pass-rate 0.90

# Playwright E2E suite (with app running on localhost:3000)
pnpm test:e2e
```

---

## Project Structure

```text
opspilot/
├── apps/web/                 # Next.js 15, TypeScript, Tailwind v4, Design System, Jest & Playwright
├── packages/mcp-server/      # Standards-compliant TypeScript MCP Server (@modelcontextprotocol/sdk)
├── services/ai-engine/       # Python FastAPI, Pydantic v2, Hybrid RAG, Idempotent Queue, 12-case Evals
├── docs/DESIGN_SYSTEM.md     # Full Design System specification & token reference
├── docker-compose.yml        # Postgres (pgvector) + Redis + FastAPI + Next.js
└── .github/workflows/ci.yml  # Automated CI: Typecheck, Build, Jest, Pytest & LLM Eval Gate
```

---

## Author

**Josua Simatupang** — Frontend & Full-Stack Software Engineer  
[LinkedIn](https://www.linkedin.com/in/josuasimatupang) · [GitHub](https://github.com/boogerjosh)
