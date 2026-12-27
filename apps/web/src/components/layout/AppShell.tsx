"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bot,
  Cpu,
  FileStack,
  GitBranch,
  Moon,
  Palette,
  PanelLeft,
  PanelRight,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ToolTraceCard } from "@/components/ai/ToolTraceCard";
import { useWorkspaceStore } from "@/lib/store";
import type { UserRole } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/", label: "Copilot Workspace", icon: Bot },
  { href: "/documents", label: "Documents & RAG", icon: FileStack },
  { href: "/workflows", label: "Workflow Queue", icon: GitBranch },
  { href: "/evals", label: "Evals & Telemetry", icon: Activity },
  { href: "/design-system", label: "Design System", icon: Palette },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    role,
    theme,
    sidebarOpen,
    traceDrawerOpen,
    activeTraces,
    activeCitations,
    highlightedChunkId,
    lastLatencyMs,
    lastTokens,
    setRole,
    toggleTheme,
    setSidebarOpen,
    setTraceDrawerOpen,
  } = useWorkspaceStore();

  const currentNav = NAV_ITEMS.find((n) => n.href === pathname) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Navigation Sidebar (240px) */}
      {sidebarOpen && (
        <aside
          aria-label="Primary Navigation"
          className="w-[240px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between"
        >
          <div>
            <div className="flex h-14 items-center gap-2.5 px-4 border-b border-[var(--border-subtle)]">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white shadow-[var(--shadow-xs)]">
                <Cpu className="h-4 w-4" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight">OpsPilot</div>
                <div className="text-[11px] text-[var(--text-muted)]">Agentic FinOps</div>
              </div>
            </div>

            <nav className="p-2.5 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-transparent"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-3 m-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-primary)]">Runtime Stack</span>
              <Badge variant="success">Online</Badge>
            </div>
            <div className="flex flex-wrap gap-1">
              <Badge variant="indigo">MCP</Badge>
              <Badge variant="neutral">pgvector</Badge>
              <Badge variant="neutral">FastAPI</Badge>
              <Badge variant="neutral">Redis</Badge>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              Zero-Key Demo Mode active. Set OpenAI/Anthropic keys in <code>.env</code> for live LLM inference.
            </p>
          </div>
        </aside>
      )}

      {/* Main Content + Top Command Bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle sidebar"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <PanelLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[var(--text-muted)] hidden sm:inline">Workspace</span>
              <span className="text-[var(--text-muted)] hidden sm:inline">/</span>
              <span className="font-semibold tracking-tight truncate">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Demo RBAC Role Switcher */}
            <div className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <label htmlFor="rbac-role" className="text-[11px] text-[var(--text-muted)] hidden md:inline">
                RBAC:
              </label>
              <select
                id="rbac-role"
                aria-label="RBAC Role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer"
              >
                <option value="admin">Admin (Approve)</option>
                <option value="analyst">Analyst (Propose)</option>
                <option value="viewer">Viewer (Read-only)</option>
              </select>
            </div>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle theme"
              onClick={toggleTheme}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {pathname === "/" && (
              <Button
                variant={traceDrawerOpen ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTraceDrawerOpen(!traceDrawerOpen)}
                aria-label="Toggle trace inspector"
              >
                <PanelRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Trace</span>
              </Button>
            )}
          </div>
        </header>

        <div className="flex-1 flex min-h-0">
          <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6">{children}</main>

          {/* Right Agent Trace Inspector (360px, Copilot route) */}
          {pathname === "/" && traceDrawerOpen && (
            <aside
              aria-label="Agent Trace Inspector"
              className="hidden xl:flex w-[360px] shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex-col overflow-y-auto"
            >
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                    Agent Trace Inspector
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    MCP tool calls &amp; retrieved pgvector chunks
                  </p>
                </div>
                {lastLatencyMs !== null && (
                  <Badge variant="indigo">{lastLatencyMs}ms</Badge>
                )}
              </div>

              <div className="p-4 space-y-4">
                {lastTokens !== null && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                      <span className="text-[10px] uppercase text-[var(--text-muted)] block">Latency</span>
                      <span className="font-mono-code font-semibold tabular-nums">{lastLatencyMs} ms</span>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
                      <span className="text-[10px] uppercase text-[var(--text-muted)] block">Est. Tokens</span>
                      <span className="font-mono-code font-semibold tabular-nums">{lastTokens} tok</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    MCP Execution Spans ({activeTraces.length})
                  </div>
                  {activeTraces.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] rounded-md border border-dashed border-[var(--border-subtle)] p-3">
                      Send a query in the Copilot workspace to inspect live MCP tool spans and timings.
                    </p>
                  ) : (
                    activeTraces.map((span) => <ToolTraceCard key={span.span_id} span={span} />)
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Grounded Chunks ({activeCitations.length})
                  </div>
                  {activeCitations.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No retrieved chunks selected.</p>
                  ) : (
                    activeCitations.map((chunk) => {
                      const active = highlightedChunkId === chunk.chunk_id;
                      return (
                        <div
                          key={chunk.chunk_id}
                          className={`rounded-md border p-2.5 text-xs space-y-1 transition-colors ${
                            active
                              ? "border-[var(--accent-primary)] bg-[var(--accent-subtle)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-code font-semibold text-[var(--accent-text)]">
                              {chunk.chunk_id}
                            </span>
                            <span className="font-mono-code text-[11px] text-[var(--text-muted)] tabular-nums">
                              score {chunk.score}
                            </span>
                          </div>
                          <div className="font-medium text-[var(--text-primary)]">{chunk.section}</div>
                          <p className="text-[var(--text-secondary)] leading-relaxed">{chunk.text}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
