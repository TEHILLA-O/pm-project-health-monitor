import Link from "next/link";
import { TrackerError } from "@/components/tracker-error";
import { listReports } from "@/lib/review";

export default async function ReportsPage() {
  try {
    const reports = await listReports();
    return (
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-4xl">Reports</h1>
          <p className="mt-2 max-w-xl text-muted">
            Fourteen days, each rebuilt from the same task dates. A day changes when work becomes overdue, a block starts, or a stage goes quiet.
          </p>
        </header>
        <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-card">
          {reports.map((report) => (
            <li key={report.reportId}>
              <Link href={`/reports/${report.reportId}`} className="hover-row flex flex-col gap-2 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-5">
                <div>
                  <p className="font-medium">{report.asOfLabel}</p>
                  <p className="text-sm text-muted">{report.headline}</p>
                </div>
                <p className="text-sm text-muted">
                  Score {report.overallScore} · {report.counts.onTrack} on track · {report.counts.atRisk} at risk · {report.counts.offTrack} off track
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  } catch (error) {
    return <TrackerError message={error instanceof Error ? error.message : "The tracker did not load."} />;
  }
}
