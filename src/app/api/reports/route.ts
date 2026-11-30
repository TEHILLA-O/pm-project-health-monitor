import { NextResponse } from "next/server";
import { jsonError, parseQuery } from "@/lib/http";
import { listReports } from "@/lib/review";
import { noQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  try {
    return NextResponse.json({ reports: await listReports() });
  } catch (error) {
    return jsonError(error, 502);
  }
}
