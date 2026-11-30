import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-card border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-4xl">That page is not here</h1>
      <p className="mt-3 max-w-md text-muted">The link does not match a project, report, or screen in ProjectHub.</p>
      <Link href="/" className="btn mt-6 inline-flex rounded-full bg-navy px-4 py-2 text-sm text-white">
        Back to the dashboard
      </Link>
    </div>
  );
}
