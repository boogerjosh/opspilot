# OpsPilot Design System Specification

OpsPilot uses a **Linear / Vercel-inspired enterprise operations design system** built around crisp Slate neutrals, an Electric Indigo primary accent, hairline `1px` borders, strict `4px` spatial rhythm, and full **Light & Dark mode** parity.

You can inspect every live token, state, and interactive AI component in the app at **`/design-system`**.

---

## 1. Two-Layer Token Architecture (`apps/web/src/styles/tokens.css`)

Rather than hardcoding hex values inside components, all visual styling maps through semantic CSS custom properties:

| Semantic Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-canvas` | `#f8fafc` (Slate 50) | `#090d16` | Page canvas & subtle chrome |
| `--bg-surface` | `#ffffff` | `#0f1623` | Primary cards, chat panels, tables |
| `--bg-elevated` | `#f1f5f9` (Slate 100) | `#162033` | Hover surfaces, nested trace blocks, badges |
| `--border-subtle` | `#e2e8f0` (Slate 200) | `#1e293b` (Slate 800) | Hairline `1px` dividers and card frames |
| `--border-strong` | `#cbd5e1` (Slate 300) | `#334155` (Slate 700) | Focusable inputs and interactive hover borders |
| `--text-primary` | `#0f172a` (Slate 900) | `#f8fafc` (Slate 50) | Headings, body prose, primary labels |
| `--text-secondary` | `#475569` (Slate 600) | `#94a3b8` (Slate 400) | Secondary copy, timestamps, subtitles |
| `--text-muted` | `#64748b` (Slate 500) | `#64748b` (Slate 500) | Metadata, placeholders |
| `--accent-primary` | `#4f46e5` (Indigo 600) | `#6366f1` (Indigo 500) | Primary CTAs, active nav, citation highlights |
| `--accent-subtle` | `#eef2ff` (Indigo 50) | `rgba(99, 102, 241, 0.14)` | Active pills, citation chips, selection wash |
| `--status-success` | `#059669` (Emerald 600) | `#10b981` (Emerald 500) | Approved workflows, passing evals, indexed docs |
| `--status-warning` | `#d97706` (Amber 600) | `#f59e0b` (Amber 500) | Pending human approval, retrying jobs |
| `--status-danger` | `#dc2626` (Red 600) | `#ef4444` (Red 500) | Rejected actions, failed evals, DLQ alerts |

---

## 2. Typography & Spatial Scale

- **UI Sans:** `Inter` — tight tracking (`-0.02em`) on headings, crisp `14px` (`0.875rem`) base body size with `1.55` line height.
- **Technical Mono:** `JetBrains Mono` — used for MCP tool names, JSON payloads, idempotency keys, SQL/vector scores, and metrics (`font-variant-numeric: tabular-nums` enforced on all numbers so live updates never jitter).
- **Spatial Grid:** Strict `4px` increments (`4, 8, 12, 16, 24, 32px`).
  - Left Sidebar: `240px` fixed on desktop, collapsible drawer on mobile.
  - Top Command Bar: `56px` height with breadcrumb, Demo RBAC role selector, and theme toggle.
  - Right Agent Trace Inspector: `360px` collapsible panel showing live MCP tool spans, retrieved chunks, latency, and token metrics.

---

## 3. Component Inventory

### Primitives (`src/components/ui/`)
- `Button` — `primary | secondary | ghost | danger | outline` × `sm | md | lg`, WCAG `2px` Indigo focus ring.
- `Badge` — `neutral | indigo | success | warning | danger`, subtle translucent surfaces with hairline borders.
- `Card` — surface container with `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`.
- `Input` / `Textarea` — accessible labeled controls with clear focus states.
- `Skeleton` — calm shimmer placeholders for async loading.

### AI & Operations Domain Components (`src/components/ai/`)
- `CitationChip` — clickable inline source chip (`[SOP-01 · §2.3]`) linking directly to the exact retrieved document chunk in the Trace Inspector.
- `ToolTraceCard` — expandable span card displaying MCP tool name, status badge, latency (`ms`), and formatted JSON input/output.
- `ApprovalActionCard` — human-in-the-loop workflow confirmation card with idempotency key, target systems, and `Approve & Dispatch` / `Reject` controls (RBAC-aware).
- `JobStatusRow` — real-time async ingestion/workflow row (`queued` → `processing` → `retrying` → `completed`).
- `EvalScorecard` — progress bar, pass-rate summary, p95 latency, and regression threshold badge.

---

## 4. Accessibility & AI UX Guardrails

1. **WCAG 2.1 AA Contrast:** All primary text exceeds `7:1` contrast; muted labels and semantic badges meet `>= 4.5:1` in both Light and Dark modes.
2. **Keyboard First:** Full `Tab` navigation, visible focus rings (`focus-visible:ring-2`), semantic `<nav>`, `<main>`, `<aside>`, and `aria-live="polite"` on streaming agent output.
3. **Progressive Disclosure for AI:** Keep answers clean and scannable in the primary column; tuck raw MCP tool payloads, similarity scores, and latency telemetry into the collapsible Trace Inspector.
4. **Human-in-the-Loop Safety:** Mutating actions (sending compliance escalations, provisioning IT accounts, creating tasks) are **never** executed silently—the agent proposes a structured `ApprovalActionCard` with an idempotency key that requires explicit approval.
