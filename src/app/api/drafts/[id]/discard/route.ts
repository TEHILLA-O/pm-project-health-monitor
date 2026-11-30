import { jsonError } from "@/lib/http";
import { discardDraftById } from "@/lib/review";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ draft: discardDraftById(id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    return jsonError(error, message.includes("not found") ? 404 : 409);
  }
}
