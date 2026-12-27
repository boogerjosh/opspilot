import { NextResponse } from "next/server";
import { localApproveWorkflow, proxyToFastAPI } from "@/lib/engine";
import type { WorkflowProposal } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const proxied = await proxyToFastAPI<WorkflowProposal>(`/api/workflows/${id}/approve`, {
    method: "POST",
  });
  if (proxied) return NextResponse.json(proxied);
  const updated = localApproveWorkflow(id);
  if (!updated) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}
