import Link from "next/link";
import { TrackerError } from "@/components/tracker-error";
import { isOverdue, statusAsOf } from "@/lib/analysis";
import { formatShort } from "@/lib/dates";
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from "@/lib/labels";
import { getReview } from "@/lib/review";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "overdue", label: "Overdue" },
  { id: "blocked", label: "Blocked" },
  { id: "open", label: "Open" },
] as const;

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const query = await searchParams;
  const filter = FILTERS.some((item) => item.id === query.filter) ? (query.filter as (typeof FILTERS)[number]["id"]) : "all";
  try {
    const review = await getReview();
    const tasks = review.portfolio.tasks
      .map((task) => {
        const live = statusAsOf(task, review.analysis.asOf);
        const project = review.portfolio.projects.find((item) => item.id === task.projectId);
        return {
          ...task,
          live,
          overdue: isOverdue(task, review.analysis.asOf),
          projectName: project?.name ?? task.projectId,
          ownerName: review.portfolio.people.find((person) => person.id === task.ownerId)?.name ?? "Unassigned",
        };
      })
      .filter((task) => {
        if (filter === "overdue") return task.overdue;
        if (filter === "blocked") return task.live === "blocked";
        if (filter === "open") return task.live !== "done";
        return true;
      });

    return (
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-4xl">Tasks</h1>
          <p className="mt-2 text-muted">Open work, blockers, and anything past its due date.</p>
        </header>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tasks">
          {FILTERS.map((item) => (
            <Link
              key={item.id}
              href={item.id === "all" ? "/tasks" : `/tasks?filter=${item.id}`}
              className={`btn rounded-full px-3 py-1.5 text-sm ${filter === item.id ? "bg-navy text-white" : "bg-surface text-ink border border-line"}`}
              aria-current={filter === item.id ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </div>
        {tasks.length === 0 ? (
          <p className="text-sm text-muted">Nothing in this filter.</p>
        ) : (
          <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-card">
            {tasks.map((task) => (
              <li key={task.id} className="px-4 py-3 md:px-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/projects/${task.projectId}`} className="font-medium">
                    {task.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {TASK_STATUS_LABEL[task.live]}
                    {task.overdue ? " · overdue" : ""}
                  </p>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {task.projectName} · {task.ownerName} · {PRIORITY_LABEL[task.priority]}
                  {task.dueDate ? ` · due ${formatShort(task.dueDate)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
}
