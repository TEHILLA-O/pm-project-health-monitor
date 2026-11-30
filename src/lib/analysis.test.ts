import { describe, expect, it } from "vitest";
import { analyzePortfolio, buildTrend, isOverdue, statusAsOf } from "./analysis";
import { addDays } from "./dates";
import { buildNarrative } from "./narrative";
import { buildSeedPortfolio } from "./seed";
import { hasDash } from "./text";
import type { Portfolio, Task } from "./types";

const TODAY = "2026-11-30";

function task(partial: Partial<Task> & Pick<Task, "id" | "name">): Task {
  return {
    projectId: "p",
    status: "todo",
    priority: "medium",
    ownerId: "a",
    stageId: "p-build",
    dueDate: null,
    startedOn: null,
    completedOn: null,
    blockedSince: null,
    blockedBy: [],
    criticalPath: false,
    ...partial,
  };
}

function portfolio(tasks: Task[]): Portfolio {
  return {
    studio: "Test studio",
    people: [{ id: "a", name: "Ada North", role: "Producer" }],
    projects: [
      {
        id: "p",
        name: "Sample",
        client: "Client",
        summary: "A sample project.",
        ownerId: "a",
        startDate: "2026-10-01",
        dueDate: "2026-12-20",
        stages: [
          { id: "p-build", name: "Build", order: 0 },
          { id: "p-ship", name: "Ship", order: 1 },
        ],
        currentStageId: "p-build",
      },
    ],
    tasks,
  };
}

describe("status as of a day", () => {
  it("treats a completion as done only on or after that day", () => {
    const item = task({ id: "t", name: "Ship", status: "done", completedOn: "2026-11-20", startedOn: "2026-11-01" });
    expect(statusAsOf(item, "2026-11-19")).toBe("in_progress");
    expect(statusAsOf(item, "2026-11-20")).toBe("done");
  });

  it("does not call a task overdue before its due date", () => {
    const item = task({ id: "t", name: "Ship", dueDate: "2026-11-20" });
    expect(isOverdue(item, "2026-11-20")).toBe(false);
    expect(isOverdue(item, "2026-11-21")).toBe(true);
  });

  it("keeps a block out of earlier days", () => {
    const item = task({
      id: "t",
      name: "Sync",
      status: "blocked",
      blockedSince: "2026-11-20",
      startedOn: "2026-11-01",
    });
    expect(statusAsOf(item, "2026-11-19")).toBe("in_progress");
    expect(statusAsOf(item, "2026-11-20")).toBe("blocked");
  });
});

describe("score rules", () => {
  it("clamps the score between 0 and 100 and explains every deduction", () => {
    const result = analyzePortfolio(portfolio([
      task({ id: "done", name: "Done work", status: "done", completedOn: "2026-11-01" }),
      task({ id: "late", name: "Late work", dueDate: "2026-11-01", priority: "high" }),
    ]), TODAY);
    const project = result.projects[0];
    const spent = project.reasons.reduce((sum, reason) => sum + reason.points, 0);
    expect(project.score).toBe(Math.max(0, 100 - spent));
    expect(project.reasons.some((reason) => reason.title === "Late work is overdue")).toBe(true);
  });

  it("marks a critical blocked chain off track", () => {
    const result = analyzePortfolio(portfolio([
      task({
        id: "vendor",
        name: "Vendor export",
        status: "blocked",
        blockedSince: "2026-11-01",
        criticalPath: true,
        dueDate: "2026-11-10",
        priority: "high",
      }),
      task({
        id: "import",
        name: "Import",
        criticalPath: true,
        blockedBy: ["vendor"],
        dueDate: "2026-12-01",
      }),
    ]), TODAY);
    expect(result.projects[0].hasCriticalBlockedChain).toBe(true);
    expect(result.projects[0].status).toBe("off_track");
    expect(result.bottlenecks.some((item) => item.kind === "blocked_chain")).toBe(true);
  });

  it("flags an owner with seven open tasks", () => {
    const tasks = Array.from({ length: 7 }, (_, index) =>
      task({ id: `t${index}`, name: `Open ${index}`, dueDate: "2026-12-15" }),
    );
    const result = analyzePortfolio(portfolio(tasks), TODAY);
    expect(result.bottlenecks.some((item) => item.kind === "overloaded_owner")).toBe(true);
    expect(result.projects[0].reasons.some((reason) => reason.code === "overloaded_owner")).toBe(true);
  });

  it("flags a stage with no completion for two weeks", () => {
    const result = analyzePortfolio(portfolio([
      task({ id: "old", name: "Old research", status: "done", completedOn: "2026-11-01", stageId: "p-build" }),
      task({ id: "open", name: "Still open", dueDate: "2026-12-20", startedOn: "2026-11-02" }),
    ]), TODAY);
    const stall = result.projects[0].reasons.find((reason) => reason.code === "stalled_stage");
    expect(stall?.severity).toBe("critical");
  });
});

describe("demo portfolio", () => {
  const portfolioData = buildSeedPortfolio(TODAY);
  const analysis = analyzePortfolio(portfolioData, TODAY);

  it("lands the fictional studio in stable bands", () => {
    const bands = Object.fromEntries(analysis.projects.map((project) => [project.projectId, project.status]));
    expect(bands).toEqual({
      "website-redesign": "on_track",
      "mobile-app": "at_risk",
      "crm-integration": "off_track",
      "marketing-campaign": "on_track",
      "product-enhancements": "at_risk",
      "data-migration": "off_track",
      "security-compliance": "on_track",
      "brand-film": "on_track",
      "partner-onboarding": "at_risk",
      "team-handbook": "on_track",
    });
    expect(analysis.counts).toEqual({ onTrack: 5, atRisk: 3, offTrack: 2 });
  });

  it("names the risks the demo is built around", () => {
    const codes = (id: string) => analysis.projects.find((project) => project.projectId === id)!.reasons.map((reason) => reason.code);
    expect(codes("crm-integration")).toEqual(expect.arrayContaining(["blocked_chain", "overdue_task", "stalled_stage"]));
    expect(codes("data-migration")).toEqual(expect.arrayContaining(["blocked_chain", "overloaded_owner", "due_soon"]));
    expect(codes("product-enhancements")).toContain("stalled_stage");
    expect(codes("mobile-app")).toContain("overdue_task");
    expect(analysis.bottlenecks.some((item) => item.ownerName === "Amira Shah")).toBe(true);
  });

  it("keeps user facing reasons free of dash characters", () => {
    const narrative = buildNarrative(analysis);
    const strings = [
      narrative.headline,
      narrative.summary,
      narrative.digestSubject,
      narrative.digestBody,
      ...narrative.attention,
      ...narrative.projectNotes.flatMap((note) => [note.text, note.action]),
      ...analysis.projects.flatMap((project) => project.reasons.flatMap((reason) => [reason.title, reason.detail])),
      ...analysis.bottlenecks.flatMap((item) => [item.title, item.detail]),
      ...portfolioData.projects.flatMap((project) => [project.name, project.client, project.summary]),
      ...portfolioData.tasks.map((item) => item.name),
    ];
    const bad = strings.filter((value) => hasDash(value));
    expect(bad).toEqual([]);
  });

  it("reconstructs an earlier day with fewer overdue tasks", () => {
    const earlier = analyzePortfolio(portfolioData, addDays(TODAY, -14));
    expect(earlier.overdue.length).toBeLessThan(analysis.overdue.length);
    const trend = buildTrend(portfolioData, TODAY, 14);
    expect(trend).toHaveLength(14);
    expect(trend.at(-1)?.overallScore).toBe(analysis.overallScore);
    expect(trend[0].asOf).toBe(addDays(TODAY, -13));
  });
});
