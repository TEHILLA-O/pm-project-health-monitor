import { NextResponse } from "next/server";
import { isOverdue, statusAsOf } from "@/lib/analysis";
import { jsonError } from "@/lib/http";
import { getReview } from "@/lib/review";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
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
