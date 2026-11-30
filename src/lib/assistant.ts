import type { Analysis } from "./types";
import { STATUS_LABEL } from "./labels";
import { plural } from "./text";

export interface Answer {
  answer: string;
  citations: { projectId: string; title: string }[];
}

function cite(analysis: Analysis, ids: string[]): { projectId: string; title: string }[] {
  return ids
    .map((id) => analysis.projects.find((project) => project.projectId === id))
    .filter((project): project is NonNullable<typeof project> => Boolean(project))
    .map((project) => ({ projectId: project.projectId, title: project.name }));
}

export function answerFromRules(question: string, analysis: Analysis): Answer {
  const text = question.toLowerCase();
  const named = analysis.projects.filter((project) => text.includes(project.name.toLowerCase()));

  if (named.length === 1) {
    const project = named[0];
    const reasons = project.reasons.filter((reason) => reason.severity !== "info").slice(0, 3);
    const body = reasons.length
      ? reasons.map((reason) => reason.detail).join(" ")
      : "No material risk signals today.";
    return {
      answer: `${project.name} is ${STATUS_LABEL[project.status].toLowerCase()} with a health score of ${project.score}. Progress is ${project.progress} percent. ${body} Next step: ${reasons.length ? "review the points above with " + project.ownerName + "." : "keep the current pace."}`,
      citations: cite(analysis, [project.projectId]),
    };
  }

  if (text.includes("overdue")) {
    if (analysis.overdue.length === 0) {
      return { answer: "No tasks are overdue today.", citations: [] };
    }
    const lines = analysis.overdue.slice(0, 8).map((item) => `${item.taskName} on ${item.projectName} (${item.daysOverdue} ${item.daysOverdue === 1 ? "day" : "days"}, ${item.ownerName})`);
    return {
      answer: `${plural(analysis.overdue.length, "task is", "tasks are")} overdue. ${lines.join(". ")}.`,
      citations: cite(analysis, [...new Set(analysis.overdue.map((item) => item.projectId))].slice(0, 6)),
    };
  }

  if (text.includes("who") || text.includes("overload") || text.includes("owner")) {
    const loads = analysis.bottlenecks.filter((item) => item.kind === "overloaded_owner");
    if (loads.length === 0) {
      return { answer: "No owner is over the load line today. The line is 7 open tasks, or 3 high or critical open tasks.", citations: [] };
    }
    return {
      answer: loads.map((item) => item.detail).join(" "),
      citations: cite(
        analysis,
        analysis.projects.filter((project) => project.reasons.some((reason) => reason.code === "overloaded_owner")).map((project) => project.projectId),
      ),
    };
  }

  if (text.includes("bottleneck") || text.includes("blocked") || text.includes("stall")) {
    if (analysis.bottlenecks.length === 0) {
      return { answer: "No bottlenecks are open today.", citations: [] };
    }
    return {
      answer: analysis.bottlenecks.map((item) => `${item.title}. ${item.detail}`).join(" "),
      citations: cite(analysis, analysis.bottlenecks.map((item) => item.projectId).filter((id): id is string => Boolean(id))),
    };
  }

  const off = analysis.projects.filter((project) => project.status === "off_track");
  const risk = analysis.projects.filter((project) => project.status === "at_risk");
  return {
    answer: `${analysis.studio} has a health score of ${analysis.overallScore} and overall progress of ${analysis.overallProgress} percent. ${plural(off.length, "project is", "projects are")} off track${off.length ? `: ${off.map((project) => project.name).join(", ")}` : ""}. ${plural(risk.length, "project is", "projects are")} at risk${risk.length ? `: ${risk.map((project) => project.name).join(", ")}` : ""}. ${plural(analysis.overdue.length, "task is", "tasks are")} overdue.`,
    citations: cite(analysis, [...off, ...risk].map((project) => project.projectId)),
  };
}
