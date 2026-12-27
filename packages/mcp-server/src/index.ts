#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  listPendingWorkflows,
  proposeWorkflowAction,
  queryOpsMetrics,
  searchDocuments,
} from "./tools.js";

const server = new McpServer({
  name: "opspilot-mcp-server",
  version: "1.0.0",
});

server.tool(
  "search_documents",
  "Search indexed OpsPilot SOP and compliance policy chunks with relevance scores.",
  {
    query: z.string().min(2).describe("Natural-language search query"),
    topK: z.number().int().min(1).max(10).optional().default(3),
  },
  async ({ query, topK }) => {
    const hits = searchDocuments(query, topK);
    return {
      content: [{ type: "text", text: JSON.stringify({ query, count: hits.length, hits }, null, 2) }],
    };
  }
);

server.tool(
  "query_ops_metrics",
  "Retrieve live advisory operations KPIs (active advisers, load time, Lighthouse score, escalations).",
  {
    metric: z.string().optional().describe("Optional metric name filter"),
  },
  async ({ metric }) => {
    const result = queryOpsMetrics(metric);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "propose_workflow_action",
  "Draft an idempotent human-in-the-loop action request (expense approval, IT access, onboarding, or security escalation) awaiting Admin approval.",
  {
    actionType: z.enum(["expense_approval", "it_provisioning", "onboarding_handoff", "security_escalation"]),
    targetSystem: z.string().min(2),
    summary: z.string().min(5),
  },
  async ({ actionType, targetSystem, summary }) => {
    const draft = proposeWorkflowAction({ actionType, targetSystem, summary });
    return {
      content: [{ type: "text", text: JSON.stringify(draft, null, 2) }],
    };
  }
);

server.tool(
  "list_pending_workflows",
  "List pending human-in-the-loop workflow proposals queued via MCP.",
  {},
  async () => {
    const items = listPendingWorkflows();
    return {
      content: [{ type: "text", text: JSON.stringify({ count: items.length, items }, null, 2) }],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("OpsPilot MCP server error:", err);
  process.exit(1);
});
