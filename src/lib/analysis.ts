import { diffDays, formatLabel, formatShort } from "./dates";
import { PRIORITY_LABEL } from "./labels";
import type {
  Analysis,
  Bottleneck,
  HealthStatus,
  IsoDate,
  OverdueItem,
  Person,
  Portfolio,
  Priority,
  Project,
  ProjectHealth,
  Reason,
  Severity,
  Task,
  TaskStatus,
  TrackerKind,
  TrendPoint,
} from "./types";

/**
 * Health score rules. Every deduction is a reason the UI can show.
 *
 * Start at 100. Subtract:
 * - overdue task: low 3, medium 6, high 10, critical 14, plus 2 points per 4 days (max 6 extra)
 * - blocked task: 8, or 12 on the critical path. If that task is also overdue, add the base overdue points once (no day extra).
 * - stalled current stage: 10 from 7 days with no completion and no fresh start, 12 from 14 days
 * - schedule gap (expected progress minus actual): 8 from 15 points, 14 from 30 points
 * - overloaded owner on the project: 6. Overloaded means 7 open tasks, or 3 high or critical open tasks.
 * - project due within 7 days while progress is under 75 percent: 6
 *
 * A blocked chain is a link: an open task depends on a blocked or overdue task.
 * A critical path chain marks the project off track even when the score is higher.
 * Otherwise under 52 is off track, under 80 or any critical reason is at risk, and the rest are on track.
 *
 * Past days reuse the same rules. A task counts as done only on or after completedOn.
 * A blockedSince date keeps earlier days from looking blocked before the block started.
 */

const OVERDUE_BASE: Record<Priority, number> = {
  low: 3,
  medium: 6,
  high: 10,
  critical: 14,
};

export function statusAsOf(task: Task, asOf: IsoDate): TaskStatus {
  if (task.completedOn && task.completedOn <= asOf) return "done";
  if (task.blockedSince && task.blockedSince <= asOf) return "blocked";
  if (!task.blockedSince && task.status === "blocked") return "blocked";
  if (task.startedOn && task.startedOn <= asOf) return "in_progress";
  if (!task.startedOn && task.status === "in_progress") return "in_progress";
  return "todo";
}

export function isOverdue(task: Task, asOf: IsoDate): boolean {
  if (!task.dueDate) return false;
  if (statusAsOf(task, asOf) === "done") return false;
  return task.dueDate < asOf;
}

function daysOverdue(task: Task, asOf: IsoDate): number {
  if (!task.dueDate || !isOverdue(task, asOf)) return 0;
  return diffDays(asOf, task.dueDate);
}

function overduePoints(priority: Priority, days: number): { points: number; extra: number } {
  const extra = Math.min(6, Math.floor(days / 4) * 2);
  return { points: OVERDUE_BASE[priority] + extra, extra };
}

function personName(people: Person[], id: string): string {
  return people.find((person) => person.id === id)?.name ?? "Unassigned";
}

interface OwnerLoad {
  ownerId: string;
  openCount: number;
  highCount: number;
  overloaded: boolean;
}

function ownerLoads(portfolio: Portfolio, asOf: IsoDate): Map<string, OwnerLoad> {
  const loads = new Map<string, OwnerLoad>();
  for (const task of portfolio.tasks) {
    if (statusAsOf(task, asOf) === "done") continue;
    const current = loads.get(task.ownerId) ?? {
      ownerId: task.ownerId,
      openCount: 0,
      highCount: 0,
      overloaded: false,
    };
    current.openCount += 1;
    if (task.priority === "high" || task.priority === "critical") current.highCount += 1;
    loads.set(task.ownerId, current);
  }
  for (const load of loads.values()) {
    load.overloaded = load.openCount >= 7 || load.highCount >= 3;
  }
  return loads;
}

interface ChainLink {
  from: Task;
  to: Task;
  critical: boolean;
}

function chainLinks(tasks: Task[], asOf: IsoDate): ChainLink[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const links: ChainLink[] = [];
  for (const task of tasks) {
    if (statusAsOf(task, asOf) === "done") continue;
    for (const dependencyId of task.blockedBy) {
      const dependency = byId.get(dependencyId);
      if (!dependency || statusAsOf(dependency, asOf) === "done") continue;
      const dependencyBlocked = statusAsOf(dependency, asOf) === "blocked";
      if (!dependencyBlocked && !isOverdue(dependency, asOf)) continue;
      links.push({
        from: dependency,
        to: task,
        critical: dependency.criticalPath || task.criticalPath,
      });
    }
  }
  return links;
}

function stageOrder(project: Project, stageId: string): number {
  return project.stages.find((stage) => stage.id === stageId)?.order ?? 0;
}

function stallDays(project: Project, tasks: Task[], asOf: IsoDate): number | null {
  const currentOrder = stageOrder(project, project.currentStageId);
  const stageTasks = tasks.filter((task) => task.stageId === project.currentStageId);
  const openInStage = stageTasks.filter((task) => statusAsOf(task, asOf) !== "done");
  if (openInStage.length === 0) return null;
  const freshStart = openInStage.some((task) => task.startedOn && diffDays(asOf, task.startedOn) < 7);
  if (freshStart) return null;
  const completions = tasks
    .filter((task) => stageOrder(project, task.stageId) <= currentOrder && task.completedOn && task.completedOn <= asOf)
    .map((task) => task.completedOn as string);
  const anchor = completions.length > 0 ? completions.sort().at(-1)! : project.startDate;
  if (anchor > asOf) return null;
  const days = diffDays(asOf, anchor);
  return days >= 7 ? days : null;
}

function analyzeProject(
  project: Project,
  tasks: Task[],
  portfolio: Portfolio,
  loads: Map<string, OwnerLoad>,
  asOf: IsoDate,
): ProjectHealth {
  const reasons: Reason[] = [];
  const doneCount = tasks.filter((task) => statusAsOf(task, asOf) === "done").length;
  const progress = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  let expectedProgress: number | null = null;
  if (project.dueDate) {
    const duration = Math.max(1, diffDays(project.dueDate, project.startDate));
    const elapsed = Math.min(duration, Math.max(0, diffDays(asOf, project.startDate)));
    expectedProgress = Math.round((elapsed / duration) * 100);
  }

  const links = chainLinks(tasks, asOf);
  const linkedIds = new Set(links.flatMap((link) => [link.from.id, link.to.id]));
  const hasCriticalBlockedChain = links.some((link) => link.critical);

  for (const task of tasks) {
    if (!isOverdue(task, asOf)) continue;
    if (statusAsOf(task, asOf) === "blocked") continue;
    const days = daysOverdue(task, asOf);
    const { points } = overduePoints(task.priority, days);
    const severity: Severity =
      task.priority === "critical" || (task.priority === "high" && days >= 7) ? "critical" : "watch";
    reasons.push({
      code: "overdue_task",
      severity,
      title: `${task.name} is overdue`,
      detail: `${days === 1 ? "1 day" : `${days} days`} past due. Priority ${PRIORITY_LABEL[task.priority]}. Owner ${personName(portfolio.people, task.ownerId)}.`,
      points,
      taskId: task.id,
      ownerId: task.ownerId,
    });
  }

  for (const task of tasks) {
    if (statusAsOf(task, asOf) !== "blocked") continue;
    const overdue = isOverdue(task, asOf);
    const days = daysOverdue(task, asOf);
    const base = task.criticalPath ? 12 : 8;
    const points = base + (overdue ? OVERDUE_BASE[task.priority] : 0);
    const waiting = links.filter((link) => link.from.id === task.id).map((link) => link.to.name);
    const severity: Severity = task.criticalPath || (overdue && days >= 7) ? "critical" : "watch";
    const waitText = waiting.length ? ` ${waiting.join(", ")} depends on it.` : "";
    const dueText = overdue
      ? ` It is ${days === 1 ? "1 day" : `${days} days`} past due.`
      : "";
    reasons.push({
      code: linkedIds.has(task.id) ? "blocked_chain" : "blocked_task",
      severity,
      title: task.criticalPath ? `${task.name} is blocked on the critical path` : `${task.name} is blocked`,
      detail: `${personName(portfolio.people, task.ownerId)} cannot finish this task.${dueText}${waitText}`,
      points,
      taskId: task.id,
      ownerId: task.ownerId,
    });
  }

  if (links.length > 0) {
    const critical = hasCriticalBlockedChain;
    const names = [...new Set(links.flatMap((link) => [`${link.from.name} blocks ${link.to.name}`]))];
    reasons.push({
      code: "blocked_chain",
      severity: critical ? "critical" : "watch",
      title: critical ? "Blocked chain on the critical path" : "Blocked chain",
      detail: `${names.join(". ")}.`,
      points: 0,
    });
  }

  const stalled = stallDays(project, tasks, asOf);
  if (stalled !== null) {
    const stage = project.stages.find((item) => item.id === project.currentStageId)?.name ?? "This stage";
    reasons.push({
      code: "stalled_stage",
      severity: stalled >= 14 ? "critical" : "watch",
      title: `${stage} has stalled`,
      detail: `${stage} has had no completion for ${stalled} days, and nothing in the stage has started in the last week.`,
      points: stalled >= 14 ? 12 : 10,
    });
  }

  if (expectedProgress !== null) {
    const gap = expectedProgress - progress;
    if (gap >= 15) {
      reasons.push({
        code: "schedule_slip",
        severity: gap >= 30 ? "critical" : "watch",
        title: "Progress is behind the plan",
        detail: `Work is ${progress} percent complete. The calendar suggests about ${expectedProgress} percent by today.`,
        points: gap >= 30 ? 14 : 8,
      });
    } else if (progress > expectedProgress) {
      reasons.push({
        code: "schedule_ok",
        severity: "info",
        title: "Progress is ahead of the plan",
        detail: `Work is ${progress} percent complete. The calendar suggests about ${expectedProgress} percent by today.`,
        points: 0,
      });
    } else {
      reasons.push({
        code: "schedule_ok",
        severity: "info",
        title: "Progress matches the plan",
        detail: `Work is ${progress} percent complete against about ${expectedProgress} percent expected today.`,
        points: 0,
      });
    }
  }

  const openByOwner = new Map<string, number>();
  for (const task of tasks) {
    if (statusAsOf(task, asOf) === "done") continue;
    openByOwner.set(task.ownerId, (openByOwner.get(task.ownerId) ?? 0) + 1);
  }
  for (const [ownerId, openHere] of openByOwner) {
    const load = loads.get(ownerId);
    if (!load?.overloaded) continue;
    if (ownerId !== project.ownerId && openHere < 2) continue;
    reasons.push({
      code: "overloaded_owner",
      severity: "watch",
      title: `${personName(portfolio.people, ownerId)} is overloaded`,
      detail: `${personName(portfolio.people, ownerId)} has ${load.openCount} open tasks across the portfolio, ${load.highCount} of them high or critical. ${openHere === 1 ? "1 is on this project." : `${openHere} are on this project.`}`,
      points: 6,
      ownerId,
    });
  }

  if (project.dueDate && progress < 75) {
    const daysLeft = diffDays(project.dueDate, asOf);
    if (daysLeft >= 0 && daysLeft <= 7) {
      reasons.push({
        code: "due_soon",
        severity: "watch",
        title: "Due date is close",
        detail: `The project is due on ${formatLabel(project.dueDate)} and progress is ${progress} percent.`,
        points: 6,
      });
    }
  }

  if (!tasks.some((task) => isOverdue(task, asOf))) {
    reasons.push({
      code: "no_overdue",
      severity: "info",
      title: "No overdue tasks",
      detail: "Every open task is still inside its due date.",
      points: 0,
    });
  }

  if (!tasks.some((task) => statusAsOf(task, asOf) === "blocked") && links.length === 0) {
    reasons.push({
      code: "no_blocked",
      severity: "info",
      title: "No blocked work",
      detail: "Nothing on this project is waiting on a blocker.",
      points: 0,
    });
  }

  const deductions = reasons.reduce((sum, reason) => sum + reason.points, 0);
  const score = Math.max(0, Math.min(100, 100 - deductions));
  const status = statusFor(score, reasons, hasCriticalBlockedChain);
  const alerts = alertsFor(reasons);

  const rank: Record<Severity, number> = { critical: 0, watch: 1, info: 2 };
  reasons.sort((a, b) => rank[a.severity] - rank[b.severity] || b.points - a.points);

  return {
    projectId: project.id,
    name: project.name,
    client: project.client,
    summary: project.summary,
    ownerId: project.ownerId,
    ownerName: personName(portfolio.people, project.ownerId),
    score,
    status,
    progress,
    expectedProgress,
    taskCount: tasks.length,
    doneCount,
    overdueCount: tasks.filter((task) => isOverdue(task, asOf)).length,
    blockedCount: tasks.filter((task) => statusAsOf(task, asOf) === "blocked").length,
    dueDate: project.dueDate,
    startDate: project.startDate,
    currentStage: project.stages.find((stage) => stage.id === project.currentStageId)?.name ?? "Unknown",
    alerts,
    reasons,
    hasCriticalBlockedChain,
  };
}

function statusFor(score: number, reasons: Reason[], criticalChain: boolean): HealthStatus {
  if (criticalChain || score < 52) return "off_track";
  if (score < 80 || reasons.some((reason) => reason.severity === "critical")) return "at_risk";
  return "on_track";
}

function alertsFor(reasons: Reason[]): string[] {
  const alerts: string[] = [];
  if (reasons.some((reason) => reason.code === "overdue_task" || reason.detail.includes("past due"))) alerts.push("Overdue");
  if (reasons.some((reason) => reason.code === "blocked_task" || reason.code === "blocked_chain")) alerts.push("Blocked");
  if (reasons.some((reason) => reason.code === "stalled_stage")) alerts.push("Stalled");
  if (reasons.some((reason) => reason.code === "schedule_slip")) alerts.push("Slip");
  if (reasons.some((reason) => reason.code === "overloaded_owner")) alerts.push("Load");
  if (reasons.some((reason) => reason.code === "due_soon")) alerts.push("Due soon");
  return alerts;
}

function bottlenecksFor(projects: ProjectHealth[], portfolio: Portfolio, asOf: IsoDate): Bottleneck[] {
  const items: Bottleneck[] = [];
  for (const project of projects) {
    const chain = project.reasons.find((reason) => reason.code === "blocked_chain" && reason.points === 0);
    if (chain) {
      items.push({
        kind: "blocked_chain",
        severity: chain.severity,
        title: chain.title,
        detail: `${project.name}: ${chain.detail}`,
        projectId: project.projectId,
        projectName: project.name,
      });
    }
    const stall = project.reasons.find((reason) => reason.code === "stalled_stage");
    if (stall) {
      items.push({
        kind: "stalled_stage",
        severity: stall.severity,
        title: stall.title,
        detail: `${project.name}: ${stall.detail}`,
        projectId: project.projectId,
        projectName: project.name,
      });
    }
  }
  const loads = ownerLoads(portfolio, asOf);
  for (const load of loads.values()) {
    if (!load.overloaded) continue;
    const name = personName(portfolio.people, load.ownerId);
    items.push({
      kind: "overloaded_owner",
      severity: "watch",
      title: `${name} is overloaded`,
      detail: `${name} has ${load.openCount} open tasks, ${load.highCount} of them high or critical.`,
      ownerId: load.ownerId,
      ownerName: name,
    });
  }
  const rank: Record<Severity, number> = { critical: 0, watch: 1, info: 2 };
  items.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return items;
}

export function analyzePortfolio(portfolio: Portfolio, asOf: IsoDate, tracker: TrackerKind = "mock"): Analysis {
  const loads = ownerLoads(portfolio, asOf);
  const projects = portfolio.projects.map((project) =>
    analyzeProject(
      project,
      portfolio.tasks.filter((task) => task.projectId === project.id),
      portfolio,
      loads,
      asOf,
    ),
  );
  const counts = {
    onTrack: projects.filter((project) => project.status === "on_track").length,
    atRisk: projects.filter((project) => project.status === "at_risk").length,
    offTrack: projects.filter((project) => project.status === "off_track").length,
  };
  const taskCount = projects.reduce((sum, project) => sum + project.taskCount, 0);
  const overallProgress =
    taskCount === 0
      ? 0
      : Math.round(projects.reduce((sum, project) => sum + project.progress * project.taskCount, 0) / taskCount);
  const overallScore =
    projects.length === 0 ? 0 : Math.round(projects.reduce((sum, project) => sum + project.score, 0) / projects.length);

  const overdue: OverdueItem[] = [];
  for (const task of portfolio.tasks) {
    if (!isOverdue(task, asOf) || !task.dueDate) continue;
    const project = portfolio.projects.find((item) => item.id === task.projectId);
    overdue.push({
      taskId: task.id,
      taskName: task.name,
      projectId: task.projectId,
      projectName: project?.name ?? task.projectId,
      ownerId: task.ownerId,
      ownerName: personName(portfolio.people, task.ownerId),
      priority: task.priority,
      dueDate: task.dueDate,
      daysOverdue: daysOverdue(task, asOf),
      criticalPath: task.criticalPath,
    });
  }
  overdue.sort((a, b) => b.daysOverdue - a.daysOverdue || a.projectName.localeCompare(b.projectName));

  const attentionIds = projects
    .filter((project) => project.status === "off_track" || project.reasons.some((reason) => reason.severity === "critical"))
    .map((project) => project.projectId);

  return {
    asOf,
    asOfLabel: formatLabel(asOf),
    studio: portfolio.studio,
    tracker,
    projects,
    counts,
    overallProgress,
    overallScore,
    overdue,
    bottlenecks: bottlenecksFor(projects, portfolio, asOf),
    attentionIds,
  };
}

export function buildTrend(portfolio: Portfolio, asOf: IsoDate, days = 14, tracker: TrackerKind = "mock"): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = offset === 0 ? asOf : shift(asOf, -offset);
    const analysis = analyzePortfolio(portfolio, day, tracker);
    points.push({
      asOf: day,
      label: formatShort(day),
      overallScore: analysis.overallScore,
      overallProgress: analysis.overallProgress,
      onTrack: analysis.counts.onTrack,
      atRisk: analysis.counts.atRisk,
      offTrack: analysis.counts.offTrack,
    });
  }
  return points;
}

function shift(iso: IsoDate, days: number): IsoDate {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
