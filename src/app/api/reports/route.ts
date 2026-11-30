import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { listReports } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ reports: await listReports() });
  } catch (error) {
    return jsonError(error, 502);
  }
}
