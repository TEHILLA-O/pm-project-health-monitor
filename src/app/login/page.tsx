import type { Metadata } from "next";
import Link from "next/link";
import { authConfigured, safeNextPath } from "@/lib/auth";
import { pageAccess } from "@/lib/access";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const query = await searchParams;
  const access = await pageAccess();
  const next = safeNextPath(query.next);
  const failed = query.error === "1";

  return (
    <div className="mx-auto max-w-md space-y-5">
      <header>
        <h1 className="font-display text-4xl">Sign in</h1>
        <p className="mt-2 text-muted">An admin session is required to run a review or approve a draft.</p>
      </header>
      {!authConfigured() ? (
        <section className="rounded-card border border-line bg-surface p-5 shadow-card">
          <p>This site is read only.</p>
          <p className="mt-2 text-sm text-muted">Sign in stays off until an admin password is set on the server. Scores and reports remain available.</p>
          <Link href="/" className="btn mt-4 inline-flex rounded-full bg-navy px-4 py-2 text-sm text-white">
            Back to the dashboard
          </Link>
        </section>
      ) : access.signedIn ? (
        <section className="rounded-card border border-line bg-surface p-5 shadow-card">
          <p>You are signed in.</p>
          <Link href="/" className="btn mt-4 inline-flex rounded-full bg-navy px-4 py-2 text-sm text-white">
            Back to the dashboard
          </Link>
        </section>
      ) : (
        <form method="post" action="/api/auth/login" className="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="password" className="text-sm font-medium">
              Admin password
            </label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className="field mt-2 rounded-2xl" />
          </div>
          {failed ? (
            <p role="alert" className="text-sm text-off-track">
              That password is not right.
            </p>
          ) : null}
          <button type="submit" className="btn rounded-full bg-navy px-4 py-2 text-sm text-white">
            Sign in
          </button>
        </form>
      )}
    </div>
  );
}
