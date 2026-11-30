import type { DraftChannel, HealthStatus, Priority, TaskStatus } from "./types";

export const STATUS_LABEL: Record<HealthStatus, string> = {
  on_track: "On track",
  at_risk: "At risk",
  off_track: "Off track",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const CHANNEL_LABEL: Record<DraftChannel, string> = {
  slack: "Slack",
  email: "Email",
  notion: "Notion",
};
