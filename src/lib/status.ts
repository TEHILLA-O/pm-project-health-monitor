import { selectedProvider } from "./ai";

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
  };
}
