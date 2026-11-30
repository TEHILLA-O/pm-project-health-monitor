import { answerFromRules } from "./assistant";
import { todayIso } from "./dates";
import { currentDrafts, getReview, runReview } from "./review";
import type { DraftChannel } from "./types";

interface JsonRpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
}

const tools = [
  {
    name: "list_projects",
    description: "List portfolio projects with health score, status, and progress.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_project_health",
    description: "Explain one project health score, including the reasons and the next step.",
    inputSchema: {
      type: "object",
      properties: { projectId: { type: "string" }, name: { type: "string" } },
      additionalProperties: false,
    },
  },
  {
    name: "list_bottlenecks",
    description: "List blocked chains, stalled stages, and overloaded owners.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "run_daily_review",
    description: "Run the daily health review. Optionally create a draft. This never sends a message.",
    inputSchema: {
      type: "object",
      properties: {
        createDraft: { type: "boolean" },
        channel: { type: "string", enum: ["slack", "email", "notion"] },
        useAi: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "create_digest_draft",
    description: "Create a pending Slack, email, or Notion draft from the latest review. Does not send it.",
    inputSchema: {
      type: "object",
      properties: { channel: { type: "string", enum: ["slack", "email", "notion"] } },
      additionalProperties: false,
    },
  },
];

function result(id: JsonRpc["id"], value: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result: value };
}

function failure(id: JsonRpc["id"], message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code: -32603, message } };
}

function text(value: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function channel(value: unknown): DraftChannel {
  if (value === "email" || value === "notion" || value === "slack") return value;
  return "slack";
}

export async function handleMcp(body: unknown) {
  const message = (body ?? {}) as JsonRpc;
  const method = message.method;
  if (method === "initialize") {
    return result(message.id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "project-health", version: "1.0.0" },
    });
  }
  if (method === "tools/list") return result(message.id, { tools });
  if (method === "ping") return result(message.id, {});
  if (method !== "tools/call") return failure(message.id, "Method not found.");

  const name = message.params?.name;
  const args = message.params?.arguments ?? {};
  try {
    if (name === "list_projects") {
      const review = await getReview(todayIso());
      return result(message.id, text(review.analysis.projects.map((project) => ({
        projectId: project.projectId,
        name: project.name,
        client: project.client,
        status: project.status,
        score: project.score,
        progress: project.progress,
        alerts: project.alerts,
      }))));
    }
    if (name === "get_project_health") {
      const review = await getReview(todayIso());
      const project = review.analysis.projects.find((item) =>
        item.projectId === args.projectId || item.name.toLowerCase() === String(args.name ?? "").toLowerCase(),
      );
      if (!project) return failure(message.id, "Project not found.");
      const answer = answerFromRules(project.name, review.analysis);
      return result(message.id, text({ project, answer: answer.answer }));
    }
    if (name === "list_bottlenecks") {
      const review = await getReview(todayIso());
      return result(message.id, text(review.analysis.bottlenecks));
    }
    if (name === "run_daily_review") {
      const review = await runReview({
        useAi: args.useAi !== false,
        createDraft: args.createDraft === true,
        channel: channel(args.channel),
      });
      return result(message.id, text({
        reportId: review.reportId,
        source: review.source,
        note: review.note,
        headline: review.narrative.headline,
        summary: review.narrative.summary,
        counts: review.analysis.counts,
        overallScore: review.analysis.overallScore,
        overallProgress: review.analysis.overallProgress,
        draft: review.draft ?? null,
      }));
    }
    if (name === "create_digest_draft") {
      const review = await runReview({ useAi: true, createDraft: true, channel: channel(args.channel) });
      const drafts = await currentDrafts();
      return result(message.id, text({ draft: review.draft, pending: drafts.filter((draft) => draft.status === "pending").length }));
    }
    return failure(message.id, "Unknown tool.");
  } catch (error) {
    return failure(message.id, error instanceof Error ? error.message : "The tool failed.");
  }
}

export const mcpTools = tools;
