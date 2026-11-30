import { integrationStatus } from "@/lib/status";

const ROWS: { key: keyof ReturnType<typeof integrationStatus>; label: string; detail: string }[] = [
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

export default function SettingsPage() {
  const status = integrationStatus();
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-4xl">Settings</h1>
        <p className="mt-2 max-w-xl text-muted">
          Nothing here is required. With no keys, ProjectHub uses the Marlow and Pine demo and the rules engine. Credentials are read from the environment and are never shown on this page.
        </p>
      </header>
      <section className="rounded-card border border-line bg-surface p-5 shadow-card">
        <p className="text-sm text-muted">Tracker mode</p>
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
      <section className="rounded-card border border-line bg-surface p-5 text-sm text-muted shadow-card">
        <p>Set TRACKER to asana or sheets when you want a live tracker. The demo is the default.</p>
        <p className="mt-2">AI_PROVIDER can be gemini, groq, openai, or rules. The first configured key is used when this is left empty.</p>
      </section>
    </div>
  );
}
