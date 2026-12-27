"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Bot, Sparkles, User } from "lucide-react";
import { ApprovalActionCard } from "@/components/ai/ApprovalActionCard";
import { CitationChip } from "@/components/ai/CitationChip";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useWorkspaceStore } from "@/lib/store";
import type { ChatMessage, ChatResponse, WorkflowProposal } from "@/lib/types";

const PROMPT_STARTERS = [
  "What are the 4 automated post-agreement actions in adviser onboarding?",
  "Escalate missing KYC proof of residence for Adviser #ADV-501 and create a ticket",
  "Show quarterly operational KPIs, active advisers, and load time benchmarks",
  "Provision IT SSO and advisory portal access for newly cleared adviser #ADV-509",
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
        "Welcome to OpsPilot. Ask questions across your indexed financial-advisory SOPs (SOP-01 through SOP-04), query live operational KPIs via MCP, or propose human-in-the-loop compliance and IT provisioning workflows.",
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
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Agentic Operations Copilot
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Hybrid RAG + MCP tool orchestration with inline policy citations and human-in-the-loop approvals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="indigo">
            <Sparkles className="h-3 w-3" /> 1-Click Demo Ready
          </Badge>
        </div>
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
                        <span>You ({role})</span>
                      </>
                    ) : (
                      <>
                        <Bot className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        <span>OpsPilot Agent</span>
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
            placeholder="Ask about SOPs, query operational metrics, or draft a workflow escalation..."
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
