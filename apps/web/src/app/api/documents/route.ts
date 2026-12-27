import { NextResponse } from "next/server";
import { localIngestDocument, localListDocuments, proxyToFastAPI } from "@/lib/engine";
import type { DocumentRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const proxied = await proxyToFastAPI<DocumentRecord[]>("/api/documents");
  return NextResponse.json(proxied ?? localListDocuments());
}

export async function POST(req: Request) {
  const body = (await req.json()) as { title?: string; category?: string; content?: string };
  if (!body.title || !body.content || body.content.trim().length < 20) {
    return NextResponse.json(
      { error: "Title and content (>= 20 chars) are required" },
      { status: 400 }
    );
  }
  const proxied = await proxyToFastAPI<DocumentRecord>("/api/documents", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return NextResponse.json(
    proxied ??
      localIngestDocument({
        title: body.title.trim(),
        category: body.category?.trim() || "Operations",
        content: body.content.trim(),
      }),
    { status: 201 }
  );
}
