import Link from "next/link";
import { ProjectBoard, type BoardRow } from "@/components/project-board";
import { RunReview } from "@/components/run-review";
import { ScoreRing } from "@/components/score-ring";
import { TrackerError } from "@/components/tracker-error";
import { TrendChart } from "@/components/trend-chart";
import { formatShort, formatWeekday } from "@/lib/dates";
import { plural } from "@/lib/text";
import { pageAccess } from "@/lib/access";
import { getReview } from "@/lib/review";

const CARDS: { key: "onTrack" | "atRisk" | "offTrack"; label: string; className: string; rise: string }[] = [
  { key: "onTrack", label: "On track", className: "bg-on-bg", rise: "rise-1" },
  { key: "atRisk", label: "At risk", className: "bg-risk-bg", rise: "rise-2" },
  { key: "offTrack", label: "Off track", className: "bg-off-bg", rise: "rise-3" },
];

export default async function DashboardPage() {
  try {
    const [review, access] = await Promise.all([getReview(), pageAccess()]);
    const { analysis, narrative } = review;
    const total = Math.max(analysis.projects.length, 1);
    const rows: BoardRow[] = analysis.projects.map((project) => ({
      projectId: project.projectId,
      name: project.name,
      client: project.client,
      score: project.score,
      status: project.status,
      progress: project.progress,
      tasksLabel: `${project.doneCount} of ${project.taskCount}`,
      dueLabel: project.dueDate ? formatShort(project.dueDate) : "No due date",
      alerts: project.alerts,
      ownerName: project.ownerName,
      topReason: project.reasons.find((reason) => reason.severity !== "info")?.title ?? "No material risk signals",
    }));
    const lines = [
      `${plural(analysis.counts.offTrack, "project needs", "projects need")} attention now`,
      `${plural(analysis.counts.atRisk, "project is", "projects are")} at risk of delay`,
      `${plural(analysis.bottlenecks.length, "bottleneck is", "bottlenecks are")} open`,
      `${plural(analysis.overdue.length, "task is", "tasks are")} overdue`,
    ];

    return (
      <div className="space-y-5">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm text-muted">{formatWeekday(analysis.asOf)}</p>
            <h1 className="mt-1 font-display text-4xl tracking-tight md:text-5xl">Project health</h1>
            <p className="mt-2 max-w-xl text-muted">
              {analysis.studio}. {review.trackerLabel}. Risks, bottlenecks, and a daily report.
            </p>
            <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              {["Project tracker", "AI analysis", "Risk detection", "Daily health report"].map((step, index) => (
                <li key={step} className="flex items-center gap-2">
                  {index > 0 ? <span aria-hidden="true">→</span> : null}
                  {step}
                </li>
              ))}
            </ol>
          </div>
          <RunReview locked={access.lockMessage} />
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {CARDS.map((card) => {
            const count = analysis.counts[card.key];
            return (
              <article key={card.key} className={`rise ${card.rise} rounded-card border border-line p-4 shadow-card ${card.className}`}>
                <p className="text-sm">{card.label}</p>
                <p className="mt-2 font-display text-5xl">{count}</p>
                <p className="mt-1 text-sm">{Math.round((count / total) * 100)} percent of projects</p>
              </article>
            );
          })}
          <article className="rise rise-4 flex items-center justify-between rounded-card border border-line bg-surface p-4 shadow-card">
            <div>
              <p className="text-sm">Overall progress</p>
              <p className="mt-2 font-display text-5xl">{analysis.overallProgress}%</p>
              <p className="mt-1 text-sm text-muted">Work finished across the portfolio</p>
            </div>
            <ScoreRing value={analysis.overallProgress} label={`Overall progress ${analysis.overallProgress} percent`} size={84} />
          </article>
        </section>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_320px]">
          <div className="order-2 lg:order-1">
            <TrendChart points={review.trend} />
          </div>
          <aside className="order-1 rounded-card border border-line bg-surface p-4 shadow-card lg:order-2 md:p-5">
            <p className="text-sm text-muted">Daily health summary</p>
            <div className="mt-3 flex items-center gap-4">
              <ScoreRing value={analysis.overallScore} label={`Health score ${analysis.overallScore}`} size={96} />
              <div>
                <p className="font-display text-2xl leading-tight">{narrative.headline}</p>
                <p className="mt-1 text-sm text-muted">
                  {analysis.counts.onTrack} on track · {analysis.counts.atRisk} at risk · {analysis.counts.offTrack} off track
                </p>
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {lines.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden className="text-[#9a7040]">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            {review.note ? <p className="mt-3 text-sm text-muted">{review.note}</p> : null}
            <Link href={`/reports/${review.reportId}`} className="btn mt-5 flex w-full items-center justify-center rounded-full bg-navy px-4 py-2.5 text-sm text-white">
              View full health report
            </Link>
          </aside>
        </div>

        <ProjectBoard rows={rows} />

        <section className="rounded-card border border-line bg-surface p-4 shadow-card md:p-5">
          <h2 className="font-display text-2xl">Bottlenecks</h2>
          {analysis.bottlenecks.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No blocked chains, stalled stages, or overloaded owners.</p>
          ) : (
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {analysis.bottlenecks.map((item) => (
                <li key={`${item.kind}-${item.title}-${item.projectId ?? item.ownerId}`} className="rounded-2xl bg-paper px-4 py-3">
                  <p className="text-xs text-muted">{item.kind === "blocked_chain" ? "Blocked chain" : item.kind === "stalled_stage" ? "Stalled stage" : "Owner load"}</p>
                  <p className="mt-1 font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-muted">{item.detail}</p>
                  {item.projectId ? (
                    <Link href={`/projects/${item.projectId}`} className="mt-2 inline-block text-sm text-navy">
                      Open {item.projectName}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
}
