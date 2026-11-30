import { NextResponse } from "next/server";
import { requireWrite } from "@/lib/guard";
import { jsonError, parseId } from "@/lib/http";
import { approveDraftById } from "@/lib/review";
import { recordAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireWrite(request);
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  const parsed = parseId(id);
  if (!parsed.ok) return parsed.response;
  try {
    const draft = await approveDraftById(parsed.id);
    await recordAudit({ actor: gate.actor, action: "draft.approve", target: draft.id, detail: draft.status });
    return NextResponse.json({ draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    const status = message.includes("not found") ? 404 : 409;
    return jsonError(error, status);
  }
}
