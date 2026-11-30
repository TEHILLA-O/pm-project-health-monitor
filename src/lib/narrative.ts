import { z } from "zod";
import { STATUS_LABEL } from "./labels";
import { plural, soften } from "./text";
import type { Analysis, Narrative, ProjectHealth } from "./types";

export const narrativeSchema = z.object({
  headline: z.string().min(3).max(160),
  summary: z.string().min(10).max(900),
  attention: z.array(z.string().min(3).max(280)).max(8),
  projectNotes: z
    .array(
      z.object({
        projectId: z.string().min(1),
        text: z.string().min(3).max(500),
        action: z.string().min(3).max(300),
      }),
    )
    .max(20),
  digestSubject: z.string().min(3).max(140),
  digestBody: z.string().min(10).max(5000),
});

export function actionFor(project: ProjectHealth): string {
  const top = project.reasons.find((reason) => reason.points > 0);
  if (!top) return "Keep the current pace and review again tomorrow.";
  switch (top.code) {
    case "blocked_chain":
    case "blocked_task":
      return "Clear the blocked work before adding anything new.";
    case "stalled_stage":
      return "Finish one task in the current stage this week.";
    case "overloaded_owner":
      return "Move work off the overloaded owner.";
    case "overdue_task":
      return "Close or redate the overdue tasks.";
    case "schedule_slip":
      return "Cut scope or agree a new due date with the client.";
    case "due_soon":
      return "Confirm what can still ship by the due date.";
    default:
      return "Review the open tasks with the owner.";
  }
}

function noteFor(project: ProjectHealth): string {
  const meaningful = project.reasons.filter((reason) => reason.severity !== "info" || reason.points > 0);
  if (meaningful.length === 0) {
    return `${project.name} is on track. ${project.reasons.find((reason) => reason.code === "schedule_ok")?.detail ?? "No material risk signals today."}`;
  }
  return meaningful
    .slice(0, 3)
    .map((reason) => reason.detail.replace(/\.$/, ""))
    .join(". ")
    .concat(".");
}

export function buildNarrative(analysis: Analysis): Narrative {
  const { counts } = analysis;
  const headline =
    counts.offTrack > 0
      ? `${plural(counts.offTrack, "project is", "projects are")} off track`
      : counts.atRisk > 0
        ? `${plural(counts.atRisk, "project needs", "projects need")} a closer look`
        : "Every project is on track";

  const summary = [
    `Overall progress is ${analysis.overallProgress} percent.`,
    `The health score is ${analysis.overallScore}.`,
    `${plural(counts.onTrack, "project is", "projects are")} on track, ${counts.atRisk} at risk, and ${counts.offTrack} off track.`,
    `${plural(analysis.overdue.length, "task is", "tasks are")} overdue.`,
    `${plural(analysis.bottlenecks.length, "bottleneck is", "bottlenecks are")} open.`,
  ].join(" ");

  const attention = analysis.projects
    .filter((project) => analysis.attentionIds.includes(project.projectId))
    .map((project) => {
      const lead = project.reasons.find((reason) => reason.severity !== "info");
      return `${project.name} is ${STATUS_LABEL[project.status].toLowerCase()}: ${lead?.title ?? "the score dropped"}.`;
    })
    .slice(0, 6);

  const projectNotes = analysis.projects.map((project) => ({
    projectId: project.projectId,
    text: noteFor(project),
    action: actionFor(project),
  }));

  const digestSubject = `Project health ${analysis.asOfLabel}`;
  const lines = [
    `Project health for ${analysis.asOfLabel}`,
    `Studio: ${analysis.studio}`,
    "",
    headline,
    summary,
    "",
    "Projects that need attention",
    ...(attention.length ? attention.map((line) => `• ${line}`) : ["• None today."]),
    "",
    "Bottlenecks",
    ...(analysis.bottlenecks.length
      ? analysis.bottlenecks.map((item) => `• ${item.title}. ${item.detail}`)
      : ["• None today."]),
    "",
    "Next steps",
    ...analysis.projects
      .filter((project) => project.status !== "on_track")
      .map((project) => `• ${project.name}: ${actionFor(project)}`),
  ];

  return {
    headline,
    summary,
    attention,
    projectNotes,
    digestSubject,
    digestBody: lines.join("\n"),
  };
}

export function sanitizeNarrative(input: Narrative): Narrative {
  return {
    headline: soften(input.headline),
    summary: soften(input.summary),
    attention: input.attention.map((line) => soften(line)),
    projectNotes: input.projectNotes.map((note) => ({
      projectId: note.projectId,
      text: soften(note.text),
      action: soften(note.action),
    })),
    digestSubject: soften(input.digestSubject),
    digestBody: input.digestBody
      .split("\n")
      .map((line) => soften(line))
      .join("\n"),
  };
}

export function narrativeFromModel(raw: unknown, analysis: Analysis): Narrative | null {
  const parsed = narrativeSchema.safeParse(raw);
  if (!parsed.success) return null;
  const known = new Set(analysis.projects.map((project) => project.projectId));
  const notes = parsed.data.projectNotes.filter((note) => known.has(note.projectId));
  const covered = new Set(notes.map((note) => note.projectId));
  const fallback = buildNarrative(analysis);
  for (const note of fallback.projectNotes) {
    if (!covered.has(note.projectId)) notes.push(note);
  }
  return sanitizeNarrative({
    ...parsed.data,
    projectNotes: notes,
  });
}
