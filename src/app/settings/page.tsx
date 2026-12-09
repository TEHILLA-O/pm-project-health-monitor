import { pageAccess } from "@/lib/access";
import { listAudit } from "@/lib/store";
import { integrationStatus } from "@/lib/status";

const ROWS: { key: keyof ReturnType<typeof integrationStatus>; label: string; detail: string }[] = [
  { key: "database", label: "Postgres", detail: "DATABASE_URL" },
  { key: "auth", label: "Admin sign in", detail: "ADMIN_PASSWORD" },
  { key: "apiKey", label: "API key", detail: "API_KEY" },
  { key: "sentry", label: "Sentry", detail: "SENTRY_DSN" },
  { key: "gemini", label: "Gemini", detail: "GEMINI_API_KEY" },
  { key: "groq", label: "Groq", detail: "GROQ_API_KEY" },
  { key: "openai", label: "OpenAI", detail: "OPENAI_API_KEY" },
  { key: "asana", label: "Asana", detail: "ASANA_ACCESS_TOKEN" },
  { key: "sheets", label: "Google Sheets file", detail: "GOOGLE_SHEETS_SPREADSHEET_ID" },
  { key: "sheetsAuth", label: "Google Sheets auth", detail: "Access token, API key, or service account" },
  { key: "slack", label: "Slack", detail: "SLACK_BOT_TOKEN and SLACK_CHANNEL_ID" },
  { key: "gmail", label: "Gmail", detail: "GMAIL_ACCESS_TOKEN and GMAIL_TO" },
  { key: "notion", label: "Notion", detail: "NOTION_TOKEN and NOTION_PARENT_PAGE_ID" },
];

export default async function SettingsPage() {
  const status = integrationStatus();
  const access = await pageAccess();
  const audits = await listAudit(8);
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-4xl">Settings</h1>
        <p className="mt-2 max-w-xl text-muted">
          Nothing here is required. With no keys, ProjectHub uses the Marlow and Pine demo and the rules engine. Credentials are read from the environment and are never shown on this page.
        </p>
      </header>
      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <p className="text-sm text-muted">Persistence</p>
        <p className="mt-1 font-medium">{access.persistence === "postgres" ? "Postgres" : "Memory store"}</p>
        <p className="mt-2 text-sm text-muted">
          {access.persistence === "postgres"
            ? "Narratives, drafts, and the audit log stay after a restart."
            : "Nothing is saved here. A restart clears narratives, drafts, and the audit log."}
        </p>
        <p className="mt-4 text-sm text-muted">Access</p>
        <p className="mt-1 font-medium">{access.signedIn ? "Signed in as admin" : access.authOn ? "Sign in is on" : "This site is read only"}</p>
        <p className="mt-4 text-sm text-muted">Tracker mode</p>
        <p className="mt-1 font-medium">{status.tracker === "mock" ? "Demo tracker" : status.tracker === "asana" ? "Asana" : "Google Sheets"}</p>
        <p className="mt-4 text-sm text-muted">Narrative writer</p>
        <p className="mt-1 font-medium">
          {status.ai === "rules" ? "Rules" : status.ai === "gemini" ? "Gemini" : status.ai === "groq" ? "Groq" : "OpenAI"}
        </p>
      </section>
      <ul className="divide-y divide-line rounded-card border border-line bg-surface shadow-card">
        {ROWS.map((row) => {
          const on = Boolean(status[row.key]);
          return (
            <li key={row.key} className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-medium">{row.label}</p>
                <p className="text-sm text-muted">{row.detail}</p>
              </div>
              <p className={`text-sm ${on ? "text-on-track" : "text-muted"}`}>{on ? "Configured" : "Not set"}</p>
            </li>
          );
        })}
      </ul>
      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <h2 className="font-display text-2xl">Recent sensitive actions</h2>
        {audits.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No sensitive actions yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {audits.map((event) => (
              <li key={event.id} className="py-2">
                <p className="font-medium">{event.action}</p>
                <p className="text-muted">
                  {event.actor}
                  {event.target ? ` · ${event.target}` : ""}
                  {event.detail ? ` · ${event.detail}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-card border border-line bg-surface p-5 text-sm text-muted shadow-card">
        <p>Set TRACKER to asana or sheets when you want a live tracker. The sample studio is the default.</p>
        <p className="mt-2">AI_PROVIDER can be gemini, groq, openai, or rules. The first configured key is used when this is left empty.</p>
      </section>
    </div>
  );
}
