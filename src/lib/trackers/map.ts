import type { IsoDate, Person, Portfolio, Priority, Project, Stage, Task, TaskStatus } from "../types";

export interface AsanaProjectPayload {
  gid: string;
  name: string;
  due_on?: string | null;
  start_on?: string | null;
  notes?: string | null;
  archived?: boolean;
  owner?: { gid?: string; name?: string } | null;
}

export interface AsanaTaskPayload {
  gid: string;
  name: string;
  due_on?: string | null;
  completed?: boolean;
  completed_at?: string | null;
  assignee?: { gid?: string; name?: string } | null;
  tags?: { gid?: string; name?: string }[];
  memberships?: { section?: { gid?: string; name?: string } | null }[];
  dependencies?: { gid?: string; name?: string }[];
}

const PRIORITIES: Priority[] = ["high", "medium", "low", "critical"];

function dateOnly(value?: string | null): IsoDate | null {
  if (!value) return null;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function personId(prefix: string, gid: string | undefined, name: string): string {
  return `${prefix}-${gid || name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "unassigned"}`;
}

export function mapAsanaPortfolio(
  projects: { project: AsanaProjectPayload; tasks: AsanaTaskPayload[] }[],
  asOf: IsoDate,
): Portfolio {
  const people = new Map<string, Person>();
  const mappedProjects: Project[] = [];
  const mappedTasks: Task[] = [];

  const ensurePerson = (gid: string | undefined, name: string | undefined, role: string): string => {
    const label = name?.trim() || "Unassigned";
    const id = personId("asana", gid, label);
    if (!people.has(id)) people.set(id, { id, name: label, role });
    return id;
  };

  for (const entry of projects) {
    if (entry.project.archived) continue;
    const projectId = `asana-${entry.project.gid}`;
    const stages: Stage[] = [];
    const stageByName = new Map<string, string>();
    const addStage = (name: string) => {
      const label = name.trim() || "General";
      const existing = stageByName.get(label);
      if (existing) return existing;
      const id = `${projectId}-stage-${stages.length + 1}`;
      stageByName.set(label, id);
      stages.push({ id, name: label, order: stages.length });
      return id;
    };

    const ownerId = ensurePerson(entry.project.owner?.gid, entry.project.owner?.name, "Owner");
    let firstOpenStage: string | null = null;

    for (const task of entry.tasks) {
      const section = task.memberships?.find((item) => item.section?.name)?.section?.name || "General";
      const stageId = addStage(section);
      const tags = (task.tags ?? []).map((tag) => (tag.name ?? "").toLowerCase());
      const priority = PRIORITIES.find((item) => tags.includes(item)) ?? "medium";
      const blocked = tags.includes("blocked");
      const status: TaskStatus = task.completed ? "done" : blocked ? "blocked" : tags.includes("in progress") ? "in_progress" : "todo";
      const assigneeId = ensurePerson(task.assignee?.gid, task.assignee?.name, "Assignee");
      if (!task.completed && !firstOpenStage) firstOpenStage = stageId;
      mappedTasks.push({
        id: `asana-task-${task.gid}`,
        projectId,
        name: task.name,
        status,
        priority,
        ownerId: task.assignee ? assigneeId : ownerId,
        stageId,
        dueDate: dateOnly(task.due_on),
        startedOn: null,
        completedOn: dateOnly(task.completed_at),
        blockedSince: null,
        blockedBy: (task.dependencies ?? []).map((item) => `asana-task-${item.gid}`).filter((id) => id !== "asana-task-undefined"),
        criticalPath: tags.includes("critical"),
      });
    }

    if (stages.length === 0) addStage("General");
    const startDate =
      dateOnly(entry.project.start_on) ??
      mappedTasks.filter((task) => task.projectId === projectId && task.dueDate).map((task) => task.dueDate as string).sort()[0] ??
      asOf;
    mappedProjects.push({
      id: projectId,
      name: entry.project.name,
      client: "Asana",
      summary: (entry.project.notes ?? "").replace(/\s+/g, " ").trim().slice(0, 280) || "Imported from Asana.",
      ownerId,
      startDate,
      dueDate: dateOnly(entry.project.due_on),
      stages,
      currentStageId: firstOpenStage ?? stages[stages.length - 1].id,
    });
  }

  return {
    studio: "Asana workspace",
    people: [...people.values()],
    projects: mappedProjects,
    tasks: mappedTasks,
  };
}

export interface SheetRow {
  project: string;
  client: string;
  owner: string;
  stage: string;
  task: string;
  assignee: string;
  status: string;
  priority: string;
  due: string;
  start: string;
  critical: string;
  blockedBy: string;
  completed: string;
  blockedSince: string;
}

const HEADER_ALIASES: Record<keyof SheetRow, string[]> = {
  project: ["project", "project name"],
  client: ["client"],
  owner: ["owner", "project owner"],
  stage: ["stage"],
  task: ["task", "task name"],
  assignee: ["assignee", "task owner"],
  status: ["status"],
  priority: ["priority"],
  due: ["due", "due date"],
  start: ["start", "start date"],
  critical: ["critical", "critical path"],
  blockedBy: ["blocked by", "blockedby", "depends on"],
  completed: ["completed", "completed on"],
  blockedSince: ["blocked since"],
};

function normaliseHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[_/]+/g, " ").replace(/\s+/g, " ");
}

export function rowsFromSheet(values: string[][]): SheetRow[] {
  if (values.length === 0) throw new Error("The sheet is empty.");
  const headers = values[0].map(normaliseHeader);
  const index = new Map<keyof SheetRow, number>();
  for (const key of Object.keys(HEADER_ALIASES) as (keyof SheetRow)[]) {
    const found = headers.findIndex((header) => HEADER_ALIASES[key].includes(header));
    if (found >= 0) index.set(key, found);
  }
  if (!index.has("project") || !index.has("task")) {
    throw new Error("The sheet needs Project and Task columns.");
  }
  return values.slice(1).filter((row) => row.some((cell) => cell.trim())).map((row) => {
    const cell = (key: keyof SheetRow) => {
      const at = index.get(key);
      return at === undefined ? "" : (row[at] ?? "").trim();
    };
    return {
      project: cell("project"),
      client: cell("client"),
      owner: cell("owner"),
      stage: cell("stage"),
      task: cell("task"),
      assignee: cell("assignee"),
      status: cell("status"),
      priority: cell("priority"),
      due: cell("due"),
      start: cell("start"),
      critical: cell("critical"),
      blockedBy: cell("blockedBy"),
      completed: cell("completed"),
      blockedSince: cell("blockedSince"),
    };
  }).filter((row) => row.project && row.task);
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
}

function parseStatus(value: string): TaskStatus {
  const text = value.toLowerCase().replace(/[_-]+/g, " ").trim();
  if (text === "done" || text === "complete" || text === "completed") return "done";
  if (text === "blocked") return "blocked";
  if (text === "in progress" || text === "doing" || text === "started") return "in_progress";
  return "todo";
}

function parsePriority(value: string): Priority {
  const text = value.toLowerCase().trim();
  if (text === "critical" || text === "high" || text === "medium" || text === "low") return text;
  return "medium";
}

function truthy(value: string): boolean {
  const text = value.toLowerCase().trim();
  return text === "yes" || text === "true" || text === "y" || text === "1" || text === "critical";
}

export function mapSheetRows(values: string[][], asOf: IsoDate): Portfolio {
  const rows = rowsFromSheet(values);
  if (rows.length === 0) throw new Error("The sheet has headers but no tasks.");
  const people = new Map<string, Person>();
  const ensure = (name: string, role: string) => {
    const label = name.trim() || "Unassigned";
    const id = `sheet-${slug(label)}`;
    if (!people.has(id)) people.set(id, { id, name: label, role });
    return id;
  };

  const groups = new Map<string, SheetRow[]>();
  for (const row of rows) {
    const list = groups.get(row.project) ?? [];
    list.push(row);
    groups.set(row.project, list);
  }

  const projects: Project[] = [];
  const tasks: Task[] = [];

  for (const [name, group] of groups) {
    const projectId = `sheet-${slug(name)}`;
    const stages: Stage[] = [];
    const stageIds = new Map<string, string>();
    const addStage = (label: string) => {
      const stageName = label.trim() || "General";
      const existing = stageIds.get(stageName);
      if (existing) return existing;
      const id = `${projectId}-stage-${stages.length + 1}`;
      stageIds.set(stageName, id);
      stages.push({ id, name: stageName, order: stages.length });
      return id;
    };
    const ownerId = ensure(group.find((row) => row.owner)?.owner || group[0].assignee, "Owner");
    const taskIds = new Map<string, string>();
    group.forEach((row, index) => {
      taskIds.set(row.task.toLowerCase(), `${projectId}-task-${index + 1}`);
    });
    let firstOpen: string | null = null;
    group.forEach((row, index) => {
      const stageId = addStage(row.stage);
      const status = parseStatus(row.status);
      if (status !== "done" && !firstOpen) firstOpen = stageId;
      const blockedBy = row.blockedBy
        .split(/[|,]/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
        .map((item) => taskIds.get(item))
        .filter((item): item is string => Boolean(item));
      tasks.push({
        id: `${projectId}-task-${index + 1}`,
        projectId,
        name: row.task,
        status,
        priority: parsePriority(row.priority),
        ownerId: ensure(row.assignee || row.owner, "Assignee"),
        stageId,
        dueDate: dateOnly(row.due),
        startedOn: null,
        completedOn: status === "done" ? dateOnly(row.completed) ?? asOf : dateOnly(row.completed),
        blockedSince: status === "blocked" ? dateOnly(row.blockedSince) : null,
        blockedBy,
        criticalPath: truthy(row.critical),
      });
    });
    const starts = group.map((row) => dateOnly(row.start)).filter((item): item is string => Boolean(item)).sort();
    projects.push({
      id: projectId,
      name,
      client: group.find((row) => row.client)?.client || "Sheet",
      summary: "Imported from Google Sheets.",
      ownerId,
      startDate: starts[0] ?? asOf,
      dueDate: dateOnly(group.map((row) => row.due).filter(Boolean).sort().at(-1) ?? "") ,
      stages,
      currentStageId: firstOpen ?? stages[stages.length - 1].id,
    });
  }

  return { studio: "Google Sheets", people: [...people.values()], projects, tasks };
}
