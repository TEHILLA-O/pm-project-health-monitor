import { createSign } from "node:crypto";
import { fetchWithRetry } from "../outbound";
import { buildSeedPortfolio } from "../seed";
import type { IsoDate, Portfolio, TrackerKind } from "../types";
import { mapAsanaPortfolio, mapSheetRows, type AsanaProjectPayload, type AsanaTaskPayload } from "./map";

export interface LoadedTracker {
  portfolio: Portfolio;
  tracker: TrackerKind;
}

function trackerMode(): TrackerKind | "mock" {
  const value = (process.env.TRACKER || "mock").toLowerCase();
  if (value === "asana") return "asana";
  if (value === "sheets" || value === "sheet" || value === "google") return "sheets";
  return "mock";
}

async function asanaGet(url: string, token: string): Promise<{ data: unknown; next?: string }> {
  const response = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
    retries: 1,
    timeoutMs: 20_000,
  });
  if (!response.ok) throw new Error(`Asana returned ${response.status}`);
  const payload = (await response.json()) as { data?: unknown; next_page?: { uri?: string } | null };
  return { data: payload.data, next: payload.next_page?.uri };
}

async function loadAsana(asOf: IsoDate): Promise<Portfolio> {
  const token = process.env.ASANA_ACCESS_TOKEN;
  if (!token) throw new Error("Asana is selected but ASANA_ACCESS_TOKEN is not set.");
  const workspace = process.env.ASANA_WORKSPACE_GID;
  const fields = "name,due_on,start_on,notes,archived,owner,owner.name";
  let url = `https://app.asana.com/api/1.0/projects?archived=false&limit=20&opt_fields=${fields}`;
  if (workspace) url += `&workspace=${encodeURIComponent(workspace)}`;
  const projects: AsanaProjectPayload[] = [];
  for (let page = 0; page < 3 && url; page += 1) {
    const result = await asanaGet(url, token);
    projects.push(...((result.data as AsanaProjectPayload[]) ?? []));
    url = result.next ?? "";
  }
  const open = projects.filter((project) => !project.archived).slice(0, 12);
  if (open.length === 0) throw new Error("Asana returned no projects.");
  const taskFields = "name,due_on,completed,completed_at,assignee,assignee.name,tags,tags.name,memberships,memberships.section.name,dependencies";
  const packed: { project: AsanaProjectPayload; tasks: AsanaTaskPayload[] }[] = [];
  for (const project of open) {
    const tasks: AsanaTaskPayload[] = [];
    let taskUrl = `https://app.asana.com/api/1.0/tasks?project=${project.gid}&limit=100&opt_fields=${encodeURIComponent(taskFields)}`;
    for (let page = 0; page < 4 && taskUrl; page += 1) {
      const result = await asanaGet(taskUrl, token);
      tasks.push(...((result.data as AsanaTaskPayload[]) ?? []));
      taskUrl = result.next ?? "";
    }
    packed.push({ project, tasks });
  }
  const portfolio = mapAsanaPortfolio(packed, asOf);
  if (portfolio.projects.length === 0) throw new Error("Asana returned no open projects.");
  return portfolio;
}

async function googleToken(): Promise<string> {
  if (process.env.GOOGLE_SHEETS_ACCESS_TOKEN) return process.env.GOOGLE_SHEETS_ACCESS_TOKEN;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !key) throw new Error("Google Sheets needs an access token, a service account, or an API key.");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: email,
      scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  ).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const assertion = `${header}.${claim}.${signer.sign(key).toString("base64url")}`;
  const response = await fetchWithRetry("https://oauth2.googleapis.com/token", {
    method: "POST",
    retries: 1,
    timeoutMs: 15_000,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) throw new Error("Google token exchange failed.");
  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) throw new Error("Google token exchange failed.");
  return payload.access_token;
}

async function loadSheets(asOf: IsoDate): Promise<Portfolio> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("Google Sheets is selected but GOOGLE_SHEETS_SPREADSHEET_ID is not set.");
  const range = process.env.GOOGLE_SHEETS_RANGE || "Sheet1!A1:N";
  const apiKey = process.env.GOOGLE_SHEETS_API_KEY;
  const useKey = Boolean(apiKey) && !process.env.GOOGLE_SHEETS_ACCESS_TOKEN && !process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`);
  const headers: Record<string, string> = {};
  if (useKey) url.searchParams.set("key", apiKey as string);
  else headers.Authorization = `Bearer ${await googleToken()}`;
  const response = await fetchWithRetry(url, { headers, cache: "no-store", retries: 1, timeoutMs: 20_000 });
  if (!response.ok) throw new Error(`Google Sheets returned ${response.status}`);
  const payload = (await response.json()) as { values?: string[][] };
  return mapSheetRows(payload.values ?? [], asOf);
}

export async function loadPortfolio(asOf: IsoDate): Promise<LoadedTracker> {
  const mode = trackerMode();
  if (mode === "asana") return { portfolio: await loadAsana(asOf), tracker: "asana" };
  if (mode === "sheets") return { portfolio: await loadSheets(asOf), tracker: "sheets" };
  return { portfolio: buildSeedPortfolio(asOf), tracker: "mock" };
}

export function trackerLabel(kind: TrackerKind): string {
  if (kind === "asana") return "Live from Asana";
  if (kind === "sheets") return "Live from Google Sheets";
  return "Demo tracker";
}
