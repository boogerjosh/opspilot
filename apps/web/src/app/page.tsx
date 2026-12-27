"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowUp, Bot, CheckCircle2, FileText, Play, Sparkles, User } from "lucide-react";
import { ApprovalActionCard } from "@/components/ai/ApprovalActionCard";
import { CitationChip } from "@/components/ai/CitationChip";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWorkspaceStore } from "@/lib/store";
import type { ChatMessage, ChatResponse, WorkflowProposal } from "@/lib/types";

const GUIDED_DEMO_PROMPT =
  "I'm a new remote hire — can I expense a $450 monitor, and please request GitHub & Slack access for me?";

const PROMPT_STARTERS = [
  "How much is our home-office equipment budget and how many PTO days do we get?",
  "What are the 4 automated Day-1 onboarding actions after signing an offer?",
  "Submit expense reimbursement for my $450 home-office monitor under the stipend",
  "Show live team helpdesk metrics, active employees, and load time benchmarks",
];

export default function CopilotPage() {
  const queryClient = useQueryClient();
  const { role, highlightedChunkId, inspectExecution } = useWorkspaceStore();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      content:
        "Hi! I'm OpsPilot — your AI Company Handbook & IT/HR Helpdesk. Ask anything about remote work, expenses, PTO, or Day-1 onboarding, and I'll answer with exact handbook citations and draft safe approval requests when you need IT or Finance to take action.",
      timestamp: new Date().toISOString(),
    },
  ]);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, role }),
      });
      if (!res.ok) throw new Error("Failed to query OpsPilot");
      return (await res.json()) as ChatResponse;
    },
    onSuccess: (data) => {
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: "assistant",
        content: data.reply,
        timestamp: new Date().toISOString(),
        citations: data.citations,
        traces: data.traces,
        proposed_workflow: data.proposed_workflow,
        latency_ms: data.latency_ms,
        estimated_tokens: data.estimated_tokens,
        mode: data.mode,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      inspectExecution({
        traces: data.traces,
        citations: data.citations,
        latencyMs: data.latency_ms,
        tokens: data.estimated_tokens,
        chunkId: data.citations[0]?.chunk_id ?? null,
      });
      if (data.proposed_workflow) {
        queryClient.invalidateQueries({ queryKey: ["workflows"] });
      }
    },
  });

  const workflowAction = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "approve" | "reject" }) => {
      const res = await fetch(`/api/workflows/${id}/${action}`, { method: "POST" });
      if (!res.ok) throw new Error("Workflow action failed");
      return (await res.json()) as WorkflowProposal;
    },
    onSuccess: (updated) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.proposed_workflow?.id === updated.id
            ? { ...m, proposed_workflow: updated }
            : m
        )
      );
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
  });

  function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || chatMutation.isPending) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        sender: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      },
    ]);
    setInput("");
    chatMutation.mutate(trimmed);
  }

  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-5">
      {/* Header Banner + 1-Click Guided Demo */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            AI Company Handbook &amp; IT/HR Helpdesk
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Ask questions across your company docs with verified citations—and approve AI-drafted IT or expense requests safely.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => sendPrompt(GUIDED_DEMO_PROMPT)}
          disabled={chatMutation.isPending}
        >
          <Play className="h-3.5 w-3.5" />
          Try 1-Click Demo
        </Button>
      </div>

      {/* 3-Step Recruiter-Friendly "How It Works" Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <Link
          href="/documents"
          className="group rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 hover:border-[var(--accent-primary)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              1. Upload Company Docs
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            Add handbook, PTO, or IT policies to the searchable Knowledge Base.
          </p>
        </Link>

        <div className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-subtle)]/40 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            2. Ask AI (Cited Answers)
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            AI retrieves exact policy sections, shows live tool traces, and refuses to guess.
          </p>
        </div>

        <Link
          href="/workflows"
          className="group rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 hover:border-[var(--accent-primary)] transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" />
              3. Human Approves Actions
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            IT access &amp; expense requests wait for an Admin click before executing.
          </p>
        </Link>
      </div>

      {/* Prompt Starters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {PROMPT_STARTERS.map((starter) => (
          <button
            key={starter}
            type="button"
            onClick={() => sendPrompt(starter)}
            disabled={chatMutation.isPending}
            className="text-left rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            {starter}
          </button>
        ))}
      </div>

      {/* Chat Stream */}
      <div className="space-y-4" aria-live="polite">
        {messages.map((msg) => (
          <div key={msg.id} className="space-y-2.5">
            <Card
              className={
                msg.sender === "user"
                  ? "bg-[var(--bg-elevated)] border-[var(--border-strong)]"
                  : "bg-[var(--bg-surface)]"
              }
            >
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {msg.sender === "user" ? (
                      <>
                        <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                        <span>You ({role === "analyst" ? "member" : role})</span>
                      </>
                    ) : (
                      <>
                        <Bot className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        <span>OpsPilot AI</span>
                      </>
                    )}
                  </div>
                  {msg.latency_ms && (
                    <div className="flex items-center gap-2 text-[11px] font-mono-code text-[var(--text-muted)] tabular-nums">
                      {msg.mode && (
                        <Badge variant={msg.mode === "live" ? "success" : "neutral"}>
                          {msg.mode === "live" ? "Live Gemini" : "Demo"}
                        </Badge>
                      )}
                      <span>{msg.latency_ms}ms</span>
                      <span>·</span>
                      <span>{msg.estimated_tokens} tok</span>
                    </div>
                  )}
                </div>

                <div className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
                  {msg.content}
                </div>

                {msg.citations && msg.citations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {msg.citations.map((chunk) => (
                      <CitationChip
                        key={chunk.chunk_id}
                        chunk={chunk}
                        active={highlightedChunkId === chunk.chunk_id}
                        onClick={() =>
                          inspectExecution({
                            traces: msg.traces || [],
                            citations: msg.citations || [],
                            latencyMs: msg.latency_ms,
                            tokens: msg.estimated_tokens,
                            chunkId: chunk.chunk_id,
                          })
                        }
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {msg.proposed_workflow && (
              <ApprovalActionCard
                workflow={msg.proposed_workflow}
                role={role}
                loading={workflowAction.isPending}
                onApprove={(id) => workflowAction.mutate({ id, action: "approve" })}
                onReject={(id) => workflowAction.mutate({ id, action: "reject" })}
              />
            )}
          </div>
        ))}

        {chatMutation.isPending && (
          <Card>
            <CardContent className="space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="sticky bottom-0 pt-2 pb-1 bg-[var(--bg-canvas)]"
      >
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-sm)] focus-within:border-[var(--accent-primary)]">
          <input
            type="text"
            aria-label="Ask OpsPilot"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about PTO, home-office expenses, onboarding, or request IT access..."
            className="flex-1 bg-transparent px-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <Button type="submit" size="sm" disabled={!input.trim() || chatMutation.isPending}>
            <ArrowUp className="h-4 w-4" />
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}
