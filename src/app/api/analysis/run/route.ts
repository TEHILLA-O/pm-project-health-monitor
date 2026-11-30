import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { runReview } from "@/lib/review";
import type { DraftChannel } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      useAi?: boolean;
      createDraft?: boolean;
      channel?: DraftChannel;
    };
    const channel: DraftChannel = body.channel === "email" || body.channel === "notion" ? body.channel : "slack";
    const review = await runReview({
      useAi: body.useAi !== false,
      createDraft: body.createDraft === true,
      channel,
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
