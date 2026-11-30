import { NextResponse } from "next/server";
import { todayIso } from "@/lib/dates";
import { integrationStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export function GET() {
  const status = integrationStatus();
  return NextResponse.json({ ok: true, asOf: todayIso(), ...status });
}
