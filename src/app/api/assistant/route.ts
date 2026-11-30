import { NextResponse } from "next/server";
import { writeAnswer } from "@/lib/ai";
import { answerFromRules } from "@/lib/assistant";
import { jsonError } from "@/lib/http";
import { getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { question?: string };
    const question = (body.question ?? "").trim();
    if (question.length < 2) return jsonError(new Error("Ask a question about the portfolio."));
    const review = await getReview();
    const rules = answerFromRules(question, review.analysis);
    const answer = await writeAnswer(question, review.analysis, rules);
    return NextResponse.json(answer);
  } catch (error) {
    return jsonError(error, 502);
  }
}
