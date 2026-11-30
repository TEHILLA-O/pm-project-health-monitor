import { selectedProvider } from "./ai";
import { todayIso } from "./dates";
import { getStorage, storageMode } from "./store";

export function integrationStatus() {
  return {
    tracker: (process.env.TRACKER || "mock").toLowerCase(),
    ai: selectedProvider(),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    groq: Boolean(process.env.GROQ_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
    asana: Boolean(process.env.ASANA_ACCESS_TOKEN),
    sheets: Boolean(process.env.GOOGLE_SHEETS_SPREADSHEET_ID),
    sheetsAuth: Boolean(
      process.env.GOOGLE_SHEETS_ACCESS_TOKEN || process.env.GOOGLE_SHEETS_API_KEY || process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    ),
    slack: Boolean(process.env.SLACK_BOT_TOKEN && process.env.SLACK_CHANNEL_ID),
    gmail: Boolean(process.env.GMAIL_ACCESS_TOKEN && process.env.GMAIL_TO),
    notion: Boolean(process.env.NOTION_TOKEN && process.env.NOTION_PARENT_PAGE_ID),
    database: Boolean(process.env.DATABASE_URL),
    auth: Boolean(process.env.ADMIN_PASSWORD),
    apiKey: Boolean(process.env.API_KEY),
    sentry: Boolean(process.env.SENTRY_DSN),
  };
}

function mode(on: boolean, off: "demo" | "off" = "off"): "live" | "demo" | "off" {
  return on ? "live" : off;
}

export async function integrationReport() {
  const status = integrationStatus();
  const driver = storageMode();
  let storageReachable = driver === "memory";
  if (driver === "postgres") storageReachable = await getStorage().ping();
  const trackerLive = status.tracker === "asana" || status.tracker === "sheets";
  return {
    ok: driver === "memory" || storageReachable,
    asOf: todayIso(),
    storage: { mode: driver === "postgres" ? (storageReachable ? "live" : "error") : "demo", driver },
    auth: { mode: mode(status.auth, "demo") },
    apiKey: { mode: mode(status.apiKey) },
    tracker: { mode: trackerLive ? "live" : "demo", source: status.tracker },
    ai: { mode: status.ai === "rules" ? "demo" : "live", provider: status.ai },
    slack: { mode: mode(status.slack) },
    gmail: { mode: mode(status.gmail) },
    notion: { mode: mode(status.notion) },
    sentry: { mode: mode(status.sentry) },
    cors: { mode: process.env.CORS_ORIGINS ? "live" : "off" },
  };
}
