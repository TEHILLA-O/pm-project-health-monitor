import { afterEach, describe, expect, it } from "vitest";
import { answerFromRules } from "./assistant";
import { analyzePortfolio } from "./analysis";
import { extractJson } from "./ai";
import { buildNarrative, narrativeFromModel } from "./narrative";
import { buildSeedPortfolio } from "./seed";
import { approveDraftById, discardDraftById, runReview } from "./review";
import { createDraft, resetStore } from "./store";
import { mapAsanaPortfolio, mapSheetRows } from "./trackers/map";
import { handleMcp } from "./mcp";
import { hasDash } from "./text";

const TODAY = "2026-11-30";

afterEach(() => {
  resetStore();
  delete process.env.SLACK_BOT_TOKEN;
  delete process.env.SLACK_CHANNEL_ID;
  delete process.env.TRACKER;
});

describe("narrative parser", () => {
  const analysis = analyzePortfolio(buildSeedPortfolio(TODAY), TODAY);

  it("accepts fenced JSON and strips dash characters", () => {
    const raw = {
      headline: "Two projects are off-track",
      summary: "The portfolio needs a same day decision on the blocked chain.",
      attention: ["CRM Integration is off-track"],
      projectNotes: [{ projectId: "crm-integration", text: "Vendor block is real-time.", action: "Clear it." }],
      digestSubject: "Project health",
      digestBody: "Line one of the digest body for the studio.",
    };
    const narrative = narrativeFromModel(JSON.parse(JSON.stringify(raw)), analysis);
    expect(narrative?.headline).toBe("Two projects are off track");
    expect(narrative?.summary.includes("-")).toBe(false);
    expect(narrative?.projectNotes.some((note) => note.projectId === "website-redesign")).toBe(true);
  });

  it("rejects a reply that is not the schema", () => {
    expect(narrativeFromModel({ headline: "Hi" }, analysis)).toBeNull();
  });

  it("reads JSON inside a fence", () => {
    expect(extractJson("```json\n{\"ok\":true}\n```")).toEqual({ ok: true });
  });

  it("builds a rules narrative without dash characters", () => {
    const narrative = buildNarrative(analysis);
    expect(hasDash(narrative.digestBody)).toBe(false);
    expect(narrative.headline).toBe("2 projects are off track");
  });
});

describe("drafts never send themselves", () => {
  it("holds an approved Slack draft when no token is set", async () => {
    const review = await runReview({ asOf: TODAY, useAi: false, createDraft: true, channel: "slack" });
    const first = review.draft!;
    const again = await runReview({ asOf: TODAY, useAi: false, createDraft: true, channel: "slack" });
    expect(again.draft?.id).toBe(first.id);
    const approved = await approveDraftById(first.id);
    expect(approved.status).toBe("approved");
    expect(approved.status).not.toBe("sent");
    await expect(approveDraftById(first.id)).rejects.toThrow(/waiting/);
  });

  it("discards without sending", async () => {
    const draft = await createDraft({ channel: "email", subject: "Health", body: "Body", reportId: "20261130" });
    const discarded = await discardDraftById(draft.id);
    expect(discarded.status).toBe("discarded");
    expect(discarded.resultNote).toMatch(/Nothing was sent/);
  });
});

describe("tracker mappers", () => {
  it("maps an Asana project, section, and blocked tag", () => {
    const portfolio = mapAsanaPortfolio(
      [
        {
          project: { gid: "1", name: "Site", due_on: "2026-12-20", start_on: "2026-10-01", owner: { gid: "o", name: "Jonah Ellis" } },
          tasks: [
            {
              gid: "t1",
              name: "Design",
              completed: true,
              completed_at: "2026-11-01T10:00:00.000Z",
              assignee: { gid: "o", name: "Jonah Ellis" },
              memberships: [{ section: { name: "Design" } }],
            },
            {
              gid: "t2",
              name: "Build",
              completed: false,
              due_on: "2026-11-01",
              tags: [{ name: "blocked" }, { name: "High" }, { name: "critical" }],
              assignee: { gid: "p", name: "Priya Raman" },
              memberships: [{ section: { name: "Build" } }],
              dependencies: [{ gid: "t1" }],
            },
          ],
        },
      ],
      TODAY,
    );
    expect(portfolio.projects).toHaveLength(1);
    const open = portfolio.tasks.find((task) => task.name === "Build");
    expect(open?.status).toBe("blocked");
    expect(open?.priority).toBe("high");
    expect(open?.criticalPath).toBe(true);
    const analysis = analyzePortfolio(portfolio, TODAY, "asana");
    expect(analysis.projects[0].overdueCount).toBe(1);
  });

  it("maps sheet rows into a blocked chain", () => {
    const portfolio = mapSheetRows(
      [
        ["Project", "Client", "Owner", "Stage", "Task", "Assignee", "Status", "Priority", "Due", "Start", "Critical", "Blocked by", "Completed", "Blocked since"],
        ["Ledger", "Finance", "Samir Adeyemi", "Load", "Trial load", "Samir Adeyemi", "blocked", "high", "2026-11-01", "2026-10-01", "yes", "", "", "2026-11-10"],
        ["Ledger", "Finance", "Samir Adeyemi", "Reconcile", "Reconciliation", "Samir Adeyemi", "todo", "medium", "2026-12-02", "2026-10-01", "yes", "Trial load", "", ""],
      ],
      TODAY,
    );
    const analysis = analyzePortfolio(portfolio, TODAY, "sheets");
    expect(analysis.projects[0].hasCriticalBlockedChain).toBe(true);
    expect(analysis.projects[0].status).toBe("off_track");
  });
});

describe("assistant and mcp", () => {
  it("answers from the rules without inventing a project", () => {
    const analysis = analyzePortfolio(buildSeedPortfolio(TODAY), TODAY);
    const overdue = answerFromRules("What is overdue?", analysis);
    expect(overdue.answer).toContain("10 tasks are overdue");
    expect(overdue.answer).toContain("Trial load");
    expect(hasDash(overdue.answer)).toBe(false);
    const who = answerFromRules("Who is overloaded?", analysis);
    expect(who.answer).toContain("Amira Shah");
    const one = answerFromRules("How is Website Redesign doing?", analysis);
    expect(one.citations[0]?.projectId).toBe("website-redesign");
  });

  it("lists tools and runs a review without sending", async () => {
    const listed = await handleMcp({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(JSON.stringify(listed)).toContain("run_daily_review");
    const ran = (await handleMcp({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "run_daily_review", arguments: { createDraft: true, channel: "email", useAi: false } },
    })) as { result: { content: { text: string }[] } };
    const payload = JSON.parse(ran.result.content[0].text) as { draft: { status: string }; headline: string };
    expect(payload.headline).toBe("2 projects are off track");
    expect(payload.draft.status).toBe("pending");
  });
});
