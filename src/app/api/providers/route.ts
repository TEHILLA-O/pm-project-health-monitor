import { NextResponse } from "next/server";
import { integrationStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(integrationStatus());
}
