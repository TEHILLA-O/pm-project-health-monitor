import { NextResponse } from "next/server";
import { parseQuery } from "@/lib/http";
import { noQuery } from "@/lib/schemas";
import { integrationStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  return NextResponse.json(integrationStatus());
}
