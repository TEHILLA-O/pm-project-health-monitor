import Link from "next/link";
import { notFound } from "next/navigation";
import { ScoreRing } from "@/components/score-ring";
import { StatusPill } from "@/components/status-pill";
import { TrackerError } from "@/components/tracker-error";
import { isOverdue, statusAsOf } from "@/lib/analysis";
import { formatLabel } from "@/lib/dates";
import { PRIORITY_LABEL, TASK_STATUS_LABEL } from "@/lib/labels";
import { getReview } from "@/lib/review";
import type { HealthStatus } from "@/lib/types";

function tone(status: HealthStatus): "on" | "risk" | "off" {
  if (status === "on_track") return "on";
  if (status === "at_risk") return "risk";
  return "off";
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let review;
  try {
    review = await getReview();
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
  const project = review.analysis.projects.find((item) => item.projectId === id);
  if (!project) notFound();
  const source = review.portfolio.projects.find((item) => item.id === id);
    const note = review.narrative.projectNotes.find((item) => item.projectId === id);
    const people = new Map(review.portfolio.people.map((person) => [person.id, person.name]));
    const tasks = review.portfolio.tasks.filter((task) => task.projectId === id);
    const deductions = project.reasons.filter((reason) => reason.points > 0);
    const steady = project.reasons.filter((reason) => reason.points === 0 && reason.code !== "blocked_chain");
    const chain = project.reasons.find((reason) => reason.code === "blocked_chain" && reason.points === 0);

    return (
      <div className="space-y-5">
        <Link href="/projects" className="text-sm text-muted">
          All projects
        </Link>
        <header className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card sm:flex-row sm:items-center">
          <ScoreRing value={project.score} label={`${project.name} health ${project.score}`} tone={tone(project.status)} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-4xl">{project.name}</h1>
              <StatusPill status={project.status} />
            </div>
            <p className="mt-2 text-muted">{project.client}</p>
            <p className="mt-2 max-w-2xl text-sm">{project.summary}</p>
            <p className="mt-2 text-sm text-muted">
              Owner {project.ownerName} · stage {project.currentStage} · {project.progress} percent complete
              {project.dueDate ? ` · due ${formatLabel(project.dueDate)}` : ""}
            </p>
          </div>
        </header>

        {chain ? (
          <section className="rounded-card border border-line bg-off-bg p-4">
            <h2 className="font-medium">{chain.title}</h2>
            <p className="mt-1 text-sm">{chain.detail}</p>
          </section>
        ) : null}

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-card border border-line bg-surface p-5 shadow-card">
            <h2 className="font-display text-2xl">What lowered the score</h2>
            {deductions.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing lowered the score today.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {deductions.map((reason) => (
                  <li key={`${reason.code}-${reason.title}`} className="border-t border-line pt-3 first:border-0 first:pt-0">
                    <p className="font-medium">{reason.title}</p>
                    <p className="mt-1 text-sm text-muted">{reason.detail}</p>
                    <p className="mt-1 text-xs text-muted">Costs {reason.points} points</p>
                  </li>
                ))}
              </ul>
            )}
            {steady.length > 0 ? (
              <div className="mt-5">
                <h3 className="font-medium">What is holding steady</h3>
                <ul className="mt-2 space-y-2 text-sm text-muted">
                  {steady.map((reason) => (
                    <li key={reason.title}>{reason.detail}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {note ? (
              <p className="mt-5 rounded-2xl bg-paper px-3 py-3 text-sm">
                Next step: {note.action}
              </p>
            ) : null}
          </div>

          <div className="rounded-card border border-line bg-surface p-5 shadow-card">
            <h2 className="font-display text-2xl">Stages</h2>
            <ol className="mt-3 flex flex-wrap gap-2">
              {source?.stages.map((stage) => (
                <li
                  key={stage.id}
                  className={`rounded-full px-3 py-1 text-sm ${stage.id === source.currentStageId ? "bg-navy text-white" : "bg-paper text-muted"}`}
                >
                  {stage.name}
                </li>
              ))}
            </ol>
            <h2 className="mt-6 font-display text-2xl">Tasks</h2>
            <ul className="mt-3 divide-y divide-line">
              {tasks.map((task) => {
                const live = statusAsOf(task, review.analysis.asOf);
                const late = isOverdue(task, review.analysis.asOf);
                return (
                  <li key={task.id} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{task.name}</p>
                      <p className="text-xs text-muted">{TASK_STATUS_LABEL[live]}{late ? " · overdue" : ""}</p>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {people.get(task.ownerId) ?? "Unassigned"} · {PRIORITY_LABEL[task.priority]}
                      {task.dueDate ? ` · due ${formatLabel(task.dueDate)}` : ""}
                      {task.criticalPath ? " · critical path" : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    );
}
