import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { currentDrafts, getReview, runReview } from "@/lib/review";
import type { DraftChannel } from "@/lib/types";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ drafts: currentDrafts() });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { channel?: DraftChannel };
    const channel: DraftChannel = body.channel === "email" || body.channel === "notion" ? body.channel : "slack";
    const review = await runReview({ useAi: true, createDraft: true, channel });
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
