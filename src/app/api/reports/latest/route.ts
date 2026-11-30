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
