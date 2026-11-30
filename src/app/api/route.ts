import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const endpoints = [
  { method: "GET", path: "/api/health", purpose: "App and integration status" },
  { method: "GET", path: "/api/projects", purpose: "Portfolio with health scores" },
  { method: "GET", path: "/api/projects/:id", purpose: "One project, its reasons, and its tasks" },
  { method: "GET", path: "/api/tasks", purpose: "Tasks. Optional filter: overdue, blocked, open" },
  { method: "POST", path: "/api/analysis/run", purpose: "Run the daily review. Optional draft. Never sends." },
  { method: "GET", path: "/api/reports", purpose: "Fourteen days of health summaries" },
  { method: "GET", path: "/api/reports/latest", purpose: "Today's report" },
  { method: "GET", path: "/api/reports/:id", purpose: "One daily report by compact date id" },
  { method: "GET", path: "/api/trend", purpose: "Health score for each of the last 14 days" },
  { method: "GET", path: "/api/bottlenecks", purpose: "Blocked chains, stalled stages, overloaded owners" },
  { method: "GET", path: "/api/drafts", purpose: "Digest drafts waiting for a person" },
  { method: "POST", path: "/api/drafts", purpose: "Create a pending Slack, email, or Notion draft" },
  { method: "POST", path: "/api/drafts/:id/approve", purpose: "Approve a draft. Sends only when that channel is configured." },
  { method: "POST", path: "/api/drafts/:id/discard", purpose: "Discard a draft. Nothing is sent." },
  { method: "POST", path: "/api/assistant", purpose: "Ask a question about the current portfolio" },
  { method: "GET", path: "/api/providers", purpose: "Which optional integrations have credentials" },
  { method: "POST", path: "/api/mcp", purpose: "Stateless MCP endpoint for the same actions" },
];

export function GET() {
  return NextResponse.json({
    name: "ProjectHub",
    workflow: ["Project tracker", "AI analysis", "Risk detection", "Daily health report"],
    endpoints,
  });
}
