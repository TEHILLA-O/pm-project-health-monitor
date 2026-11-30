import { log } from "./log";
import { createPostgresStorage } from "./postgres";
import type { AuditEvent, AuditInput, SavedNarrative, Storage } from "./store-types";
import type { Draft, DraftChannel } from "./types";

interface Memory {
  narratives: Record<string, SavedNarrative>;
  drafts: Draft[];
  audits: AuditEvent[];
}

const globalStore = globalThis as typeof globalThis & { __projectHealth?: Memory };

function memory(): Memory {
  if (!globalStore.__projectHealth) {
    globalStore.__projectHealth = { narratives: {}, drafts: [], audits: [] };
  }
  return globalStore.__projectHealth;
}

function memoryStorage(): Storage {
  return {
    async saveNarrative(reportId, saved) {
      memory().narratives[reportId] = saved;
    },
    async readNarrative(reportId) {
      return memory().narratives[reportId];
    },
    async listDrafts() {
      return [...memory().drafts].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },
    async createDraft(input) {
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
    },
    async getDraft(id) {
      return memory().drafts.find((draft) => draft.id === id);
    },
    async updateDraft(id, patch) {
      const draft = memory().drafts.find((item) => item.id === id);
      if (!draft) return undefined;
      draft.status = patch.status;
      draft.resultNote = patch.resultNote;
      draft.resolvedAt = patch.resolvedAt;
      return draft;
    },
    async appendAudit(event) {
      const row: AuditEvent = {
        id: `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        at: event.at ?? new Date().toISOString(),
        actor: event.actor,
        action: event.action,
        target: event.target,
        detail: event.detail,
      };
      memory().audits.unshift(row);
      return row;
    },
    async listAudit(limit) {
      return memory().audits.slice(0, limit);
    },
    async ping() {
      return true;
    },
  };
}

let current: Storage | null = null;
let currentMode: "memory" | "postgres" | null = null;

export function storageMode(): "memory" | "postgres" {
  return process.env.DATABASE_URL ? "postgres" : "memory";
}

export function getStorage(): Storage {
  const mode = storageMode();
  if (!current || currentMode !== mode) {
    current = mode === "postgres" ? createPostgresStorage() : memoryStorage();
    currentMode = mode;
  }
  return current;
}

export function resetStore(): void {
  globalStore.__projectHealth = { narratives: {}, drafts: [], audits: [] };
  if (currentMode === "memory") current = null;
}

export async function saveNarrative(reportId: string, saved: SavedNarrative): Promise<void> {
  await getStorage().saveNarrative(reportId, saved);
}

export async function readNarrative(reportId: string): Promise<SavedNarrative | undefined> {
  return getStorage().readNarrative(reportId);
}

export async function listDrafts(): Promise<Draft[]> {
  return getStorage().listDrafts();
}

export async function createDraft(input: {
  channel: DraftChannel;
  subject: string;
  body: string;
  reportId: string;
}): Promise<Draft> {
  return getStorage().createDraft(input);
}

export async function getDraft(id: string): Promise<Draft | undefined> {
  return getStorage().getDraft(id);
}

export async function updateDraft(
  id: string,
  patch: Pick<Draft, "status" | "resultNote" | "resolvedAt">,
): Promise<Draft | undefined> {
  return getStorage().updateDraft(id, patch);
}

export async function recordAudit(event: AuditInput): Promise<void> {
  log("info", "audit", {
    actor: event.actor,
    action: event.action,
    target: event.target ?? null,
    detail: event.detail ?? null,
  });
  try {
    await getStorage().appendAudit(event);
  } catch (error) {
    log("error", "audit_persist_failed", { action: event.action, message: error instanceof Error ? error.message : "error" });
  }
}

export async function listAudit(limit = 8): Promise<AuditEvent[]> {
  return getStorage().listAudit(limit);
}

export type { AuditEvent, SavedNarrative };
