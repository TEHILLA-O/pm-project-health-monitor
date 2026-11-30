import { NextResponse } from "next/server";
import { isOverdue, statusAsOf } from "@/lib/analysis";
import { jsonError, parseQuery } from "@/lib/http";
import { getReview } from "@/lib/review";
import { taskQuery } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = parseQuery(request, taskQuery);
  if (!query.ok) return query.response;
  try {
    const filter = query.data.filter ?? "all";
    const review = await getReview();
    const tasks = review.portfolio.tasks
      .map((task) => {
        const liveStatus = statusAsOf(task, review.analysis.asOf);
        const project = review.portfolio.projects.find((item) => item.id === task.projectId);
        return {
          id: task.id,
          name: task.name,
          projectId: task.projectId,
          projectName: project?.name ?? task.projectId,
          ownerName: review.portfolio.people.find((person) => person.id === task.ownerId)?.name ?? "Unassigned",
          priority: task.priority,
          dueDate: task.dueDate,
          liveStatus,
          overdue: isOverdue(task, review.analysis.asOf),
          criticalPath: task.criticalPath,
        };
      })
      .filter((task) => {
        if (filter === "overdue") return task.overdue;
        if (filter === "blocked") return task.liveStatus === "blocked";
        if (filter === "open") return task.liveStatus !== "done";
        return true;
      });
    return NextResponse.json({ asOf: review.analysis.asOf, filter, tasks });
  } catch (error) {
    return jsonError(error, 502);
  }
}
