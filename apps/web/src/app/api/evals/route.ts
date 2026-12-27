import { NextResponse } from "next/server";
import { localRunEvals, proxyToFastAPI } from "@/lib/engine";
import type { EvalSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const proxied = await proxyToFastAPI<EvalSummary>("/api/evals");
  return NextResponse.json(proxied ?? localRunEvals());
}

export async function POST() {
  const proxied = await proxyToFastAPI<EvalSummary>("/api/evals/run", { method: "POST" });
  return NextResponse.json(proxied ?? localRunEvals());
}
