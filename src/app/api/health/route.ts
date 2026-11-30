import { NextResponse } from "next/server";
import { jsonError, parseQuery } from "@/lib/http";
import { noQuery } from "@/lib/schemas";
import { integrationReport } from "@/lib/status";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  try {
    return NextResponse.json(await integrationReport());
  } catch (error) {
    return jsonError(error, 500);
  }
}
