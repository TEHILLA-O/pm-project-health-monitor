import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const review = await getReview();
    return NextResponse.json({ asOf: review.analysis.asOf, bottlenecks: review.analysis.bottlenecks });
  } catch (error) {
    return jsonError(error, 502);
  }
}
