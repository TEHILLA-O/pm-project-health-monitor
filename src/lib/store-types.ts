import type { Draft, DraftChannel, Narrative, NarrativeSource } from "./types";

export interface SavedNarrative {
  narrative: Narrative;
  source: NarrativeSource;
  note?: string;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  target?: string;
  detail?: string;
}

export interface AuditInput {
  actor: string;
  action: string;
  target?: string;
  detail?: string;
  at?: string;
}

export interface Storage {
  saveNarrative(reportId: string, saved: SavedNarrative): Promise<void>;
  readNarrative(reportId: string): Promise<SavedNarrative | undefined>;
  listDrafts(): Promise<Draft[]>;
  createDraft(input: { channel: DraftChannel; subject: string; body: string; reportId: string }): Promise<Draft>;
  getDraft(id: string): Promise<Draft | undefined>;
  updateDraft(id: string, patch: Pick<Draft, "status" | "resultNote" | "resolvedAt">): Promise<Draft | undefined>;
  appendAudit(event: AuditInput): Promise<AuditEvent>;
  listAudit(limit: number): Promise<AuditEvent[]>;
  ping(): Promise<boolean>;
}
