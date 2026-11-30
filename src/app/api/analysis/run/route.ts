import { NextResponse } from "next/server";
import { requireWrite } from "@/lib/guard";
import { jsonError, readJson } from "@/lib/http";
import { recordAudit } from "@/lib/store";
import { runReview } from "@/lib/review";
import { runBody } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requireWrite(request);
  if (!gate.ok) return gate.response;
  const body = await readJson(request, runBody);
  if (!body.ok) return body.response;
  try {
    const review = await runReview({
      useAi: body.data.useAi !== false,
      createDraft: body.data.createDraft === true,
      channel: body.data.channel ?? "slack",
    });
    await recordAudit({
      actor: gate.actor,
      action: "review.run",
      target: review.reportId,
      detail: review.draft ? "draft created" : "no draft",
    });
    return NextResponse.json({
      reportId: review.reportId,
      source: review.source,
      note: review.note ?? null,
      headline: review.narrative.headline,
      summary: review.narrative.summary,
      counts: review.analysis.counts,
      overallScore: review.analysis.overallScore,
      overallProgress: review.analysis.overallProgress,
      attention: review.narrative.attention,
      draft: review.draft ?? null,
    });
  } catch (error) {
    return jsonError(error, 502);
  }
}
