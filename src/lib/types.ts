export type IsoDate = string;

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";

export type Priority = "low" | "medium" | "high" | "critical";

export type HealthStatus = "on_track" | "at_risk" | "off_track";

export type TrackerKind = "mock" | "asana" | "sheets";

export type NarrativeSource = "rules" | "gemini" | "groq" | "openai";

export type DraftChannel = "slack" | "email" | "notion";

export type DraftStatus = "pending" | "approved" | "discarded" | "sent" | "failed";

export type Severity = "info" | "watch" | "critical";

export type ReasonCode =
  | "overdue_task"
  | "blocked_task"
  | "blocked_chain"
  | "overloaded_owner"
  | "stalled_stage"
  | "schedule_slip"
  | "due_soon"
  | "schedule_ok"
  | "no_overdue"
  | "no_blocked";

export interface Person {
  id: string;
  name: string;
  role: string;
}

export interface Stage {
  id: string;
  name: string;
  order: number;
}

export interface Task {
  id: string;
  projectId: string;
  name: string;
  status: TaskStatus;
  priority: Priority;
  ownerId: string;
  stageId: string;
  dueDate: IsoDate | null;
  startedOn: IsoDate | null;
  completedOn: IsoDate | null;
  blockedSince: IsoDate | null;
  blockedBy: string[];
  criticalPath: boolean;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  summary: string;
  ownerId: string;
  startDate: IsoDate;
  dueDate: IsoDate | null;
  stages: Stage[];
  currentStageId: string;
}

export interface Portfolio {
  studio: string;
  people: Person[];
  projects: Project[];
  tasks: Task[];
}

export interface Reason {
  code: ReasonCode;
  severity: Severity;
  title: string;
  detail: string;
  points: number;
  taskId?: string;
  ownerId?: string;
}

export interface ProjectHealth {
  projectId: string;
  name: string;
  client: string;
  summary: string;
  ownerId: string;
  ownerName: string;
  score: number;
  status: HealthStatus;
  progress: number;
  expectedProgress: number | null;
  taskCount: number;
  doneCount: number;
  overdueCount: number;
  blockedCount: number;
  dueDate: IsoDate | null;
  startDate: IsoDate;
  currentStage: string;
  alerts: string[];
  reasons: Reason[];
  hasCriticalBlockedChain: boolean;
}

export interface OverdueItem {
  taskId: string;
  taskName: string;
  projectId: string;
  projectName: string;
  ownerId: string;
  ownerName: string;
  priority: Priority;
  dueDate: IsoDate;
  daysOverdue: number;
  criticalPath: boolean;
}

export interface Bottleneck {
  kind: "blocked_chain" | "overloaded_owner" | "stalled_stage";
  severity: Severity;
  title: string;
  detail: string;
  projectId?: string;
  projectName?: string;
  ownerId?: string;
  ownerName?: string;
}

export interface Analysis {
  asOf: IsoDate;
  asOfLabel: string;
  studio: string;
  tracker: TrackerKind;
  projects: ProjectHealth[];
  counts: { onTrack: number; atRisk: number; offTrack: number };
  overallProgress: number;
  overallScore: number;
  overdue: OverdueItem[];
  bottlenecks: Bottleneck[];
  attentionIds: string[];
}

export interface ProjectNote {
  projectId: string;
  text: string;
  action: string;
}

export interface Narrative {
  headline: string;
  summary: string;
  attention: string[];
  projectNotes: ProjectNote[];
  digestSubject: string;
  digestBody: string;
}

export interface TrendPoint {
  asOf: IsoDate;
  label: string;
  overallScore: number;
  overallProgress: number;
  onTrack: number;
  atRisk: number;
  offTrack: number;
}

export interface Draft {
  id: string;
  channel: DraftChannel;
  status: DraftStatus;
  subject: string;
  body: string;
  reportId: string;
  createdAt: string;
  resolvedAt?: string;
  resultNote?: string;
}
