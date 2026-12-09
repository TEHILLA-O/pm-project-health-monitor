export function TrackerError({ message }: { message: string }) {
  return (
    <section className="rounded-card border border-line bg-surface p-6 shadow-card">
      <h1 className="font-display text-4xl">The tracker did not load</h1>
      <p className="mt-3 max-w-xl text-muted">{message}</p>
      <p className="mt-3 max-w-xl text-sm text-muted">Leave TRACKER unset to use the sample studio, or check the credential for the live tracker and refresh.</p>
    </section>
  );
}
