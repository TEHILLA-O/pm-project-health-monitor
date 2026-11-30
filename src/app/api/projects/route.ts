import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const review = await getReview();
    return NextResponse.json({
      asOf: review.analysis.asOf,
      tracker: review.analysis.tracker,
      counts: review.analysis.counts,
      overallProgress: review.analysis.overallProgress,
      overallScore: review.analysis.overallScore,
      projects: review.analysis.projects,
    });
  } catch (error) {
    return jsonError(error, 502);
  }
}
