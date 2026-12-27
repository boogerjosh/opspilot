"use client";

import { create } from "zustand";
import type { DocumentChunk, TraceSpan, UserRole } from "./types";

interface WorkspaceState {
  role: UserRole;
  theme: "light" | "dark";
  sidebarOpen: boolean;
  traceDrawerOpen: boolean;
  activeTraces: TraceSpan[];
  activeCitations: DocumentChunk[];
  highlightedChunkId: string | null;
  lastLatencyMs: number | null;
  lastTokens: number | null;
  setRole: (role: UserRole) => void;
  toggleTheme: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTraceDrawerOpen: (open: boolean) => void;
  inspectExecution: (payload: {
    traces: TraceSpan[];
    citations: DocumentChunk[];
    latencyMs?: number;
    tokens?: number;
    chunkId?: string | null;
  }) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  role: "admin",
  theme: "dark",
  sidebarOpen: true,
  traceDrawerOpen: true,
  activeTraces: [],
  activeCitations: [],
  highlightedChunkId: null,
  lastLatencyMs: null,
  lastTokens: null,
  setRole: (role) => set({ role }),
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === "dark" ? "light" : "dark";
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next === "dark");
      }
      return { theme: next };
    }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setTraceDrawerOpen: (traceDrawerOpen) => set({ traceDrawerOpen }),
  inspectExecution: ({ traces, citations, latencyMs, tokens, chunkId }) =>
    set({
      activeTraces: traces,
      activeCitations: citations,
      lastLatencyMs: latencyMs ?? null,
      lastTokens: tokens ?? null,
      highlightedChunkId: chunkId ?? null,
      traceDrawerOpen: true,
    }),
}));
