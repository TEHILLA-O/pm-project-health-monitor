import { NextResponse } from "next/server";
import { isOverdue, statusAsOf } from "@/lib/analysis";
import { jsonError, parseId, parseQuery } from "@/lib/http";
import { getReview } from "@/lib/review";
import { noQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const query = parseQuery(request, noQuery);
  if (!query.ok) return query.response;
  try {
    const { id: raw } = await context.params;
    const parsed = parseId(raw);
    if (!parsed.ok) return parsed.response;
    const id = parsed.id;
    const review = await getReview();
    const project = review.analysis.projects.find((item) => item.projectId === id);
    if (!project) return jsonError(new Error("Project not found."), 404);
    const tasks = review.portfolio.tasks
      .filter((task) => task.projectId === id)
      .map((task) => ({
        ...task,
        liveStatus: statusAsOf(task, review.analysis.asOf),
        overdue: isOverdue(task, review.analysis.asOf),
        ownerName: review.portfolio.people.find((person) => person.id === task.ownerId)?.name ?? "Unassigned",
      }));
    const note = review.narrative.projectNotes.find((item) => item.projectId === id) ?? null;
    return NextResponse.json({ project, tasks, note, asOf: review.analysis.asOf });
  } catch (error) {
    return jsonError(error, 502);
  }
}
