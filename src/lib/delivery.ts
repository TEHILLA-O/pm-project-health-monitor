import { fetchWithRetry } from "./outbound";
import type { Draft, DraftStatus } from "./types";

export interface DeliveryResult {
  status: DraftStatus;
  note: string;
}

async function postJson(url: string, init: RequestInit): Promise<Response> {
  return fetchWithRetry(url, { ...init, retries: 0, timeoutMs: 15_000 });
}

function mailRaw(from: string, to: string, subject: string, body: string): string {
  const mime = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\r\n");
  return Buffer.from(mime).toString("base64url");
}

export async function deliver(draft: Draft): Promise<DeliveryResult> {
  if (draft.channel === "slack") {
    const token = process.env.SLACK_BOT_TOKEN;
    const channel = process.env.SLACK_CHANNEL_ID;
    if (!token || !channel) {
      return { status: "approved", note: "Approved and held. Slack is not configured, so nothing was sent." };
    }
    const response = await postJson("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, text: `${draft.subject}\n\n${draft.body}` }),
    });
    const payload = (await response.json()) as { ok?: boolean };
    if (!response.ok || !payload.ok) {
      return { status: "failed", note: "Slack did not accept the message. Nothing else was sent." };
    }
    return { status: "sent", note: "Sent to Slack." };
  }

  if (draft.channel === "email") {
    const token = process.env.GMAIL_ACCESS_TOKEN;
    const to = process.env.GMAIL_TO;
    if (!token || !to) {
      return { status: "approved", note: "Approved and held. Gmail is not configured, so nothing was sent." };
    }
    const from = process.env.GMAIL_FROM || "me";
    const response = await postJson("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: mailRaw(from, to, draft.subject, draft.body) }),
    });
    if (!response.ok) {
      return { status: "failed", note: "Gmail did not accept the message. Nothing else was sent." };
    }
    return { status: "sent", note: "Sent with Gmail." };
  }

  const token = process.env.NOTION_TOKEN;
  const parent = process.env.NOTION_PARENT_PAGE_ID;
  if (!token || !parent) {
    return { status: "approved", note: "Approved and held. Notion is not configured, so nothing was created." };
  }
  const children = draft.body
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => ({
      object: "block",
      type: "paragraph",
      paragraph: { rich_text: [{ type: "text", text: { content: line.slice(0, 1800) } }] },
    }));
  const response = await postJson("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Notion-Version": "2022-06-28",
    },
    body: JSON.stringify({
      parent: { page_id: parent },
      properties: {
        title: { title: [{ type: "text", text: { content: draft.subject.slice(0, 180) } }] },
      },
      children,
    }),
  });
  if (!response.ok) {
    return { status: "failed", note: "Notion did not accept the page. Nothing else was created." };
  }
  return { status: "sent", note: "Created a Notion page." };
}
