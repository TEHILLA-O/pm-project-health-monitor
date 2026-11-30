import { fetchWithRetry } from "./outbound";
import { buildNarrative, narrativeFromModel } from "./narrative";
import { soften } from "./text";
import type { Analysis, Narrative, NarrativeSource } from "./types";

export interface NarrativeAttempt {
  narrative: Narrative;
  source: NarrativeSource;
  note?: string;
}

const PROVIDERS: NarrativeSource[] = ["gemini", "groq", "openai"];

export function selectedProvider(): NarrativeSource | "rules" {
  const forced = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (forced === "rules") return "rules";
  if (forced && PROVIDERS.includes(forced as NarrativeSource)) {
    return hasKey(forced as NarrativeSource) ? (forced as NarrativeSource) : "rules";
  }
  for (const provider of PROVIDERS) {
    if (hasKey(provider)) return provider;
  }
  return "rules";
}

function hasKey(provider: NarrativeSource): boolean {
  if (provider === "gemini") return Boolean(process.env.GEMINI_API_KEY);
  if (provider === "groq") return Boolean(process.env.GROQ_API_KEY);
  return Boolean(process.env.OPENAI_API_KEY);
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

function facts(analysis: Analysis) {
  return {
    asOf: analysis.asOfLabel,
    studio: analysis.studio,
    overallScore: analysis.overallScore,
    overallProgress: analysis.overallProgress,
    counts: analysis.counts,
    projects: analysis.projects.map((project) => ({
      projectId: project.projectId,
      name: project.name,
      client: project.client,
      status: project.status,
      score: project.score,
      progress: project.progress,
      owner: project.ownerName,
      stage: project.currentStage,
      reasons: project.reasons
        .filter((reason) => reason.severity !== "info")
        .map((reason) => ({ title: reason.title, detail: reason.detail, points: reason.points })),
    })),
    bottlenecks: analysis.bottlenecks.map((item) => ({ title: item.title, detail: item.detail })),
    overdue: analysis.overdue.map((item) => ({
      task: item.taskName,
      project: item.projectName,
      days: item.daysOverdue,
      owner: item.ownerName,
    })),
  };
}

function narrativePrompt(analysis: Analysis): string {
  return [
    "Write the daily project health narrative as one JSON object.",
    "Use only the facts below. Do not invent projects, tasks, people, dates, or incidents.",
    "Do not use hyphen or dash characters in any string.",
    "Write in a calm, specific tone.",
    "projectNotes must include one entry for every projectId.",
    "digestBody is plain text. Use the bullet character • for lists.",
    "",
    "JSON keys: headline, summary, attention, projectNotes, digestSubject, digestBody.",
    "projectNotes items use projectId, text, action.",
    "attention is an array of short strings.",
    "",
    "Facts:",
    JSON.stringify(facts(analysis)),
  ].join("\n");
}

async function complete(provider: NarrativeSource, prompt: string): Promise<string> {
  if (provider === "gemini") {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const response = await fetchWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        retries: 1,
        timeoutMs: 20_000,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      },
    );
    if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  }

  const key = provider === "groq" ? process.env.GROQ_API_KEY : process.env.OPENAI_API_KEY;
  const model = provider === "groq" ? process.env.GROQ_MODEL || "llama-3.3-70b-versatile" : process.env.OPENAI_MODEL || "gpt-4o-mini";
  const url = provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const response = await fetchWithRetry(url, {
    method: "POST",
    retries: 1,
    timeoutMs: 20_000,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You return only JSON for a project health report." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`${provider} returned ${response.status}`);
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

export async function writeNarrative(analysis: Analysis, useAi = true): Promise<NarrativeAttempt> {
  const fallback = buildNarrative(analysis);
  const provider = useAi ? selectedProvider() : "rules";
  if (provider === "rules") {
    return { narrative: fallback, source: "rules" };
  }
  try {
    const text = await complete(provider, narrativePrompt(analysis));
    const narrative = narrativeFromModel(extractJson(text), analysis);
    if (!narrative) {
      return {
        narrative: fallback,
        source: "rules",
        note: "The model reply did not match the expected shape, so the rules narrative was used.",
      };
    }
    return { narrative, source: provider };
  } catch {
    return {
      narrative: fallback,
      source: "rules",
      note: "The model could not be reached, so the rules narrative was used.",
    };
  }
}

const answerSchemaShape = {
  answer: "",
  citations: [] as { projectId: string; title: string }[],
};

export async function writeAnswer(
  question: string,
  analysis: Analysis,
  rulesAnswer: { answer: string; citations: { projectId: string; title: string }[] },
): Promise<{ answer: string; citations: { projectId: string; title: string }[]; source: NarrativeSource }> {
  const provider = selectedProvider();
  if (provider === "rules") return { ...rulesAnswer, source: "rules" };
  const prompt = [
    "Answer the question about this portfolio as JSON with keys answer and citations.",
    "citations is an array of { projectId, title } using project ids from the facts.",
    "Use only the facts. Do not invent incidents. Do not use hyphen or dash characters.",
    `Question: ${question}`,
    "Facts:",
    JSON.stringify(facts(analysis)),
  ].join("\n");
  try {
    const parsed = extractJson(await complete(provider, prompt)) as Partial<typeof answerSchemaShape>;
    if (typeof parsed.answer !== "string" || parsed.answer.trim().length < 2) {
      return { ...rulesAnswer, source: "rules" };
    }
    const known = new Set(analysis.projects.map((project) => project.projectId));
    const citations = Array.isArray(parsed.citations)
      ? parsed.citations.filter(
          (item): item is { projectId: string; title: string } =>
            Boolean(item && typeof item.projectId === "string" && known.has(item.projectId) && typeof item.title === "string"),
        )
      : [];
    return {
      answer: soften(parsed.answer),
      citations: citations.map((item) => ({ projectId: item.projectId, title: soften(item.title) })),
      source: provider,
    };
  } catch {
    return { ...rulesAnswer, source: "rules" };
  }
}
