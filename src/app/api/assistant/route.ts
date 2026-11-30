import { NextResponse } from "next/server";
import { selectedProvider, writeAnswer } from "@/lib/ai";
import { answerFromRules } from "@/lib/assistant";
import { requireWrite } from "@/lib/guard";
import { jsonError, readJson } from "@/lib/http";
import { getReview } from "@/lib/review";
import { assistantBody } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJson(request, assistantBody);
  if (!body.ok) return body.response;
  try {
    const review = await getReview();
    const rules = answerFromRules(body.data.question, review.analysis);
    const provider = selectedProvider();
    if (provider === "rules") {
      return NextResponse.json({ ...rules, source: "rules" });
    }
    const gate = await requireWrite(request);
    if (!gate.ok) {
      return NextResponse.json({
        ...rules,
        source: "rules",
        note: "Live model answers need an admin session. This reply used the rules.",
      });
    }
    const answer = await writeAnswer(body.data.question, review.analysis, rules);
    return NextResponse.json(answer);
  } catch (error) {
    return jsonError(error, 502);
  }
}
