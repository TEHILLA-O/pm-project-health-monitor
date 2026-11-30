import Link from "next/link";
import { notFound } from "next/navigation";
import { PrepareDraft } from "@/components/draft-actions";
import { StatusPill } from "@/components/status-pill";
import { TrackerError } from "@/components/tracker-error";
import { pageAccess } from "@/lib/access";
import { dayFromReportId, getReview } from "@/lib/review";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const day = dayFromReportId(id);
  if (!day) notFound();
  try {
    const [review, access] = await Promise.all([getReview(day), pageAccess()]);
    const { analysis, narrative } = review;
    return (
      <div className="space-y-5">
        <Link href="/reports" className="text-sm text-muted">
          All reports
        </Link>
        <header>
          <p className="text-sm text-muted">{analysis.asOfLabel}</p>
          <h1 className="mt-1 font-display text-4xl md:text-5xl">{narrative.headline}</h1>
          <p className="mt-3 max-w-2xl text-muted">{narrative.summary}</p>
        </header>

        {narrative.attention.length > 0 ? (
          <section className="rounded-card border border-line bg-surface p-5 shadow-card">
            <h2 className="font-display text-2xl">Needs attention</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {narrative.attention.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="grid gap-3">
          {analysis.projects.map((project) => {
            const note = narrative.projectNotes.find((item) => item.projectId === project.projectId);
            return (
              <article key={project.projectId} className="rounded-card border border-line bg-surface p-4 shadow-card md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/projects/${project.projectId}`} className="font-medium">
                    {project.name}
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted">Score {project.score}</span>
                    <StatusPill status={project.status} />
                  </div>
                </div>
                <p className="mt-2 text-sm">{note?.text}</p>
                <p className="mt-2 text-sm text-muted">Next step: {note?.action}</p>
              </article>
            );
          })}
        </section>

        <section className="rounded-card border border-line bg-surface p-5 shadow-card">
          <h2 className="font-display text-2xl">Digest</h2>
          <p className="mt-1 text-sm text-muted">This stays a draft until someone approves it on the automations screen.</p>
          <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-paper p-4 font-sans text-sm">{narrative.digestBody}</pre>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <PrepareDraft channel="slack" locked={access.lockMessage} />
            <PrepareDraft channel="email" locked={access.lockMessage} />
            <PrepareDraft channel="notion" locked={access.lockMessage} />
          </div>
        </section>
      </div>
    );
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
}
