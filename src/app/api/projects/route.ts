import { NextResponse } from "next/server";
import { jsonError, parseQuery } from "@/lib/http";
import { getReview } from "@/lib/review";
import { noQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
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
