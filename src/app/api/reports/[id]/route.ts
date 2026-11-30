import { NextResponse } from "next/server";
import { jsonError, parseId, parseQuery } from "@/lib/http";
import { dayFromReportId, getReview } from "@/lib/review";
import { noQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  try {
    const { id: raw } = await context.params;
    const parsed = parseId(raw);
    if (!parsed.ok) return parsed.response;
    const id = parsed.id;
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
