import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { dayFromReportId, getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const day = dayFromReportId(id);
    if (!day) return jsonError(new Error("Report not found."), 404);
    const review = await getReview(day);
    return NextResponse.json({
      reportId: review.reportId,
      source: review.source,
      note: review.note ?? null,
      analysis: review.analysis,
      narrative: review.narrative,
    });
  } catch (error) {
    return jsonError(error, 502);
  }
}
