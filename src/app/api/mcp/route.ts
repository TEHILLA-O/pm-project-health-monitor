import { NextResponse } from "next/server";
import { apiKeyConfigured } from "@/lib/auth";
import { requireWrite } from "@/lib/guard";
import { jsonError, parseQuery, readJson } from "@/lib/http";
import { handleMcp, mcpTools } from "@/lib/mcp";
import { mcpBody, noQuery } from "@/lib/schemas";
import { recordAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  if (apiKeyConfigured()) {
    return requireWrite(request, { mcp: true }).then((gate) => {
      if (!gate.ok) return gate.response;
      return describe();
    });
  }
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  return describe();
}

function describe() {
  return NextResponse.json({
    name: "project-health",
    transport: "Stateless JSON RPC at this URL",
    tools: mcpTools.map((tool) => ({ name: tool.name, description: tool.description })),
  });
}

export async function POST(request: Request) {
  const gate = await requireWrite(request, { mcp: true });
  if (!gate.ok) return gate.response;
  const body = await readJson(request, mcpBody);
  if (!body.ok) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request is not valid." } }, { status: 400 });
  }
  try {
    const response = await handleMcp(body.data);
    const method = body.data.method;
    if (method === "tools/call") {
      const params = body.data.params as { name?: string } | undefined;
      await recordAudit({ actor: gate.actor, action: "mcp.call", target: params?.name, detail: method });
    }
    return NextResponse.json(response);
  } catch (error) {
    return jsonError(error, 500);
  }
}
