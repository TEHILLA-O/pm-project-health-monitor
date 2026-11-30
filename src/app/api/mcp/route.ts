import { NextResponse } from "next/server";
import { handleMcp, mcpTools } from "@/lib/mcp";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    name: "project-health",
    transport: "Stateless JSON RPC at this URL",
    tools: mcpTools.map((tool) => ({ name: tool.name, description: tool.description })),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Expected one JSON-RPC object." } }, { status: 400 });
  }
  const response = await handleMcp(body);
  return NextResponse.json(response);
}
