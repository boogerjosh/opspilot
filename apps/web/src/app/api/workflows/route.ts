import { NextResponse } from "next/server";
import { localListWorkflows, proxyToFastAPI } from "@/lib/engine";
import type { WorkflowProposal } from "@/lib/types";

export async function GET() {
  const proxied = await proxyToFastAPI<WorkflowProposal[]>("/api/workflows");
  return NextResponse.json(proxied ?? localListWorkflows());
}
