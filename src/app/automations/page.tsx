import { DraftList } from "@/components/draft-actions";
import { RunReview } from "@/components/run-review";
import { pageAccess } from "@/lib/access";
import { currentDrafts } from "@/lib/review";

export default async function AutomationsPage() {
  const [drafts, access] = await Promise.all([currentDrafts(), pageAccess()]);
  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-4xl">Automations</h1>
          <p className="mt-2 max-w-xl text-muted">
            The review can run every morning. Messages stay as drafts until you approve them. Nothing is sent on its own.
          </p>
        </div>
        <RunReview locked={access.lockMessage} />
      </header>

      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <h2 className="font-display text-2xl">Drafts</h2>
        <div className="mt-4">
          <DraftList drafts={drafts} locked={access.lockMessage} />
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <h2 className="font-display text-2xl">Daily schedule</h2>
        <ol className="mt-4 space-y-3 text-sm">
          <li>1. A clock or a webhook starts the run.</li>
          <li>2. ProjectHub reads Asana, Google Sheets, or the sample tracker.</li>
          <li>3. The rules score every project. A model writes the narrative when a key is set.</li>
          <li>4. A Slack, email, or Notion draft is saved here.</li>
          <li>5. A person approves it. Only then does a configured channel receive it.</li>
        </ol>
        <p className="mt-4 text-sm text-muted">
          Import the workflow file from the n8n folder. Set the app address in n8n. The workflow asks ProjectHub to run the review and does not post to Slack itself.
        </p>
      </section>
    </div>
  );
}
