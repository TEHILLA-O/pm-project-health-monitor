import { NextResponse } from "next/server";
import { requireWrite } from "@/lib/guard";
import { jsonError, parseQuery, readJson } from "@/lib/http";
import { currentDrafts, getReview, runReview } from "@/lib/review";
import { draftBody, noQuery } from "@/lib/schemas";
import { recordAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  try {
    return NextResponse.json({ drafts: await currentDrafts() });
  } catch (error) {
    return jsonError(error, 500);
  }
}

export async function POST(request: Request) {
  const gate = await requireWrite(request);
  if (!gate.ok) return gate.response;
  const body = await readJson(request, draftBody);
  if (!body.ok) return body.response;
  try {
    const review = await runReview({ useAi: true, createDraft: true, channel: body.data.channel ?? "slack" });
    await recordAudit({ actor: gate.actor, action: "draft.create", target: review.draft?.id, detail: body.data.channel ?? "slack" });
    return NextResponse.json({ draft: review.draft, reportId: review.reportId });
  } catch (error) {
    const fallback = error instanceof Error ? error.message : "Request failed.";
    try {
      await getReview();
    } catch {
      return jsonError(new Error(fallback), 502);
    }
    return jsonError(error, 400);
  }
}
