import Link from "next/link";
import { ScoreRing } from "@/components/score-ring";
import { StatusPill } from "@/components/status-pill";
import { TrackerError } from "@/components/tracker-error";
import { formatShort } from "@/lib/dates";
import { getReview } from "@/lib/review";
import type { HealthStatus } from "@/lib/types";

function tone(status: HealthStatus): "on" | "risk" | "off" {
  if (status === "on_track") return "on";
  if (status === "at_risk") return "risk";
  return "off";
}

export default async function ProjectsPage() {
  try {
    const review = await getReview();
    return (
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-4xl">Projects</h1>
          <p className="mt-2 text-muted">{review.analysis.projects.length} projects at {review.analysis.studio}, scored from the tracker.</p>
        </header>
        <ul className="grid gap-3 md:grid-cols-2">
          {review.analysis.projects.map((project) => {
            const reason = project.reasons.find((item) => item.severity !== "info");
            return (
              <li key={project.projectId}>
                <Link href={`/projects/${project.projectId}`} className="hover-row flex gap-4 rounded-card border border-line bg-surface p-4 shadow-card">
                  <ScoreRing value={project.score} label={`${project.name} health ${project.score}`} size={72} tone={tone(project.status)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-medium">{project.name}</h2>
                      <StatusPill status={project.status} />
                    </div>
                    <p className="text-sm text-muted">{project.client} · {project.dueDate ? `due ${formatShort(project.dueDate)}` : "no due date"}</p>
                    <p className="mt-2 text-sm">{reason?.title ?? "No material risk signals"}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
}
