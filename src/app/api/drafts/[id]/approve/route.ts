import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { approveDraftById } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const draft = await approveDraftById(id);
    return NextResponse.json({ draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    const status = message.includes("not found") ? 404 : 409;
    return jsonError(error, status);
  }
}
