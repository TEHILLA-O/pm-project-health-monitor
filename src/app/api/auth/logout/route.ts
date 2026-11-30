import { NextResponse } from "next/server";
import { clearSessionCookie, requestIsSecure, requestOrigin } from "@/lib/auth";
import { recordAudit } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await recordAudit({ actor: "admin", action: "auth.logout" });
  const response = NextResponse.redirect(new URL("/", requestOrigin(request)), 303);
  response.headers.append("Set-Cookie", clearSessionCookie(requestIsSecure(request)));
  return response;
}
