"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-card border border-line bg-surface p-8 shadow-card">
      <h1 className="font-display text-4xl">Something went wrong</h1>
      <p className="mt-3 max-w-md text-muted">The page could not be loaded. Try again, or return to the dashboard.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn rounded-full bg-navy px-4 py-2 text-sm text-white">
          Try again
        </button>
        <Link href="/" className="btn inline-flex rounded-full border border-line px-4 py-2 text-sm">
          Back to the dashboard
        </Link>
      </div>
    </div>
  );
}
