import type { Draft, DraftChannel, Narrative, NarrativeSource } from "./types";

interface SavedNarrative {
  narrative: Narrative;
  source: NarrativeSource;
  note?: string;
}

interface Memory {
  narratives: Record<string, SavedNarrative>;
  drafts: Draft[];
}

const globalStore = globalThis as typeof globalThis & { __projectHealth?: Memory };

function memory(): Memory {
  if (!globalStore.__projectHealth) {
    globalStore.__projectHealth = { narratives: {}, drafts: [] };
  }
  return globalStore.__projectHealth;
}

export function resetStore(): void {
  globalStore.__projectHealth = { narratives: {}, drafts: [] };
}

export function saveNarrative(reportId: string, saved: SavedNarrative): void {
  memory().narratives[reportId] = saved;
}

export function readNarrative(reportId: string): SavedNarrative | undefined {
  return memory().narratives[reportId];
}

export function listDrafts(): Draft[] {
  return [...memory().drafts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function createDraft(input: {
  channel: DraftChannel;
  subject: string;
  body: string;
  reportId: string;
}): Draft {
  const existing = memory().drafts.find(
    (draft) => draft.reportId === input.reportId && draft.channel === input.channel && draft.status === "pending",
  );
  if (existing) return existing;
  const draft: Draft = {
    id: `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    channel: input.channel,
    status: "pending",
    subject: input.subject,
    body: input.body,
    reportId: input.reportId,
    createdAt: new Date().toISOString(),
  };
  memory().drafts.unshift(draft);
  return draft;
}

export function getDraft(id: string): Draft | undefined {
  return memory().drafts.find((draft) => draft.id === id);
}

export function updateDraft(id: string, patch: Pick<Draft, "status" | "resultNote" | "resolvedAt">): Draft | undefined {
  const draft = getDraft(id);
  if (!draft) return undefined;
  draft.status = patch.status;
  draft.resultNote = patch.resultNote;
  draft.resolvedAt = patch.resolvedAt;
  return draft;
}
