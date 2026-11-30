import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const review = await getReview();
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
