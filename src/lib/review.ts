import { analyzePortfolio, buildTrend } from "./analysis";
import { writeNarrative } from "./ai";
import { addDays, formatLabel, reportId as toReportId, todayIso } from "./dates";
import { deliver } from "./delivery";
import { buildNarrative } from "./narrative";
import { createDraft, getDraft, listDrafts, readNarrative, saveNarrative, updateDraft } from "./store";
import { loadPortfolio, trackerLabel } from "./trackers";
import type { Analysis, Draft, DraftChannel, IsoDate, Narrative, NarrativeSource, Portfolio, TrendPoint } from "./types";

export interface ReviewSnapshot {
  analysis: Analysis;
  narrative: Narrative;
  source: NarrativeSource;
  note?: string;
  trend: TrendPoint[];
  trackerLabel: string;
  reportId: string;
  portfolio: Portfolio;
}

async function compose(asOf: IsoDate, preferStored: boolean): Promise<ReviewSnapshot> {
  const loaded = await loadPortfolio(asOf);
  const analysis = analyzePortfolio(loaded.portfolio, asOf, loaded.tracker);
  const id = toReportId(asOf);
  const stored = preferStored ? await readNarrative(id) : undefined;
  const narrative = stored?.narrative ?? buildNarrative(analysis);
  return {
    analysis,
    narrative,
    source: stored?.source ?? "rules",
    note: stored?.note,
    trend: buildTrend(loaded.portfolio, asOf, 14, loaded.tracker),
    trackerLabel: trackerLabel(loaded.tracker),
    reportId: id,
    portfolio: loaded.portfolio,
  };
}

export async function getReview(asOf = todayIso()): Promise<ReviewSnapshot> {
  return compose(asOf, true);
}

export async function listReports(asOf = todayIso()) {
  const loaded = await loadPortfolio(asOf);
  const reports = [];
  for (let index = 0; index < 14; index += 1) {
    const day = addDays(asOf, -index);
    const analysis = analyzePortfolio(loaded.portfolio, day, loaded.tracker);
    const id = toReportId(day);
    const stored = await readNarrative(id);
    const narrative = stored?.narrative ?? buildNarrative(analysis);
    reports.push({
      reportId: id,
      asOf: day,
      asOfLabel: formatLabel(day),
      overallScore: analysis.overallScore,
      overallProgress: analysis.overallProgress,
      counts: analysis.counts,
      overdue: analysis.overdue.length,
      bottlenecks: analysis.bottlenecks.length,
      headline: narrative.headline,
      source: stored?.source ?? "rules",
      tracker: loaded.tracker,
    });
  }
  return reports;
}

export function dayFromReportId(id: string, asOf = todayIso()): IsoDate | null {
  for (let offset = 0; offset < 14; offset += 1) {
    const day = addDays(asOf, -offset);
    if (toReportId(day) === id) return day;
  }
  return null;
}

export async function runReview(options: {
  asOf?: IsoDate;
  useAi?: boolean;
  createDraft?: boolean;
  channel?: DraftChannel;
} = {}): Promise<ReviewSnapshot & { draft?: Draft }> {
  const asOf = options.asOf ?? todayIso();
  const loaded = await loadPortfolio(asOf);
  const analysis = analyzePortfolio(loaded.portfolio, asOf, loaded.tracker);
  const written = await writeNarrative(analysis, options.useAi !== false);
  const id = toReportId(asOf);
  await saveNarrative(id, { narrative: written.narrative, source: written.source, note: written.note });
  let draft: Draft | undefined;
  if (options.createDraft) {
    const channel = options.channel ?? "slack";
    draft = await createDraft({
      channel,
      subject: written.narrative.digestSubject,
      body: written.narrative.digestBody,
      reportId: id,
    });
  }
  return {
    analysis,
    narrative: written.narrative,
    source: written.source,
    note: written.note,
    trend: buildTrend(loaded.portfolio, asOf, 14, loaded.tracker),
    trackerLabel: trackerLabel(loaded.tracker),
    reportId: id,
    portfolio: loaded.portfolio,
    draft,
  };
}

export async function approveDraftById(id: string): Promise<Draft> {
  const draft = await getDraft(id);
  if (!draft) throw new Error("Draft not found.");
  if (draft.status !== "pending") throw new Error("This draft is no longer waiting for approval.");
  try {
    const result = await deliver(draft);
    return (
      (await updateDraft(id, {
        status: result.status,
        resultNote: result.note,
        resolvedAt: new Date().toISOString(),
      })) ?? draft
    );
  } catch {
    return (
      (await updateDraft(id, {
        status: "failed",
        resultNote: "Delivery failed before the message left ProjectHub.",
        resolvedAt: new Date().toISOString(),
      })) ?? draft
    );
  }
}

export async function discardDraftById(id: string): Promise<Draft> {
  const existing = await getDraft(id);
  if (!existing) throw new Error("Draft not found.");
  if (existing.status !== "pending") throw new Error("This draft is no longer waiting for approval.");
  return (
    (await updateDraft(id, {
      status: "discarded",
      resultNote: "Discarded. Nothing was sent.",
      resolvedAt: new Date().toISOString(),
    })) ?? existing
  );
}

export async function currentDrafts() {
  return listDrafts();
}
