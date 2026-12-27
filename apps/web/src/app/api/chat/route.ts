import { NextResponse } from "next/server";
import { localChat, proxyToFastAPI } from "@/lib/engine";
import type { ChatResponse, UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as { message?: string; role?: UserRole };
  const message = (body.message || "").trim();
  const role: UserRole = body.role || "admin";
  if (message.length < 2) {
    return NextResponse.json({ error: "Message is too short" }, { status: 400 });
  }

  const proxied = await proxyToFastAPI<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ message, role }),
  });
  return NextResponse.json(proxied ?? localChat(message, role));
}
