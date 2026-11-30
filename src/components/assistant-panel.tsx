"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const PROMPTS = [
  "Which projects are off track?",
  "Where are the bottlenecks?",
  "Who is overloaded?",
  "What is overdue?",
];

interface Turn {
  question: string;
  answer: string;
  source: string;
  note?: string;
}

export function AssistantPanel() {
  const [question, setQuestion] = useState(PROMPTS[0]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(next: string) {
    const text = next.trim();
    if (text.length < 2) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
      });
      const payload = (await response.json()) as { answer?: string; source?: string; error?: string; note?: string };
      if (!response.ok || !payload.answer) throw new Error(payload.error || "No answer came back.");
      setTurns((current) => [{ question: text, answer: payload.answer as string, source: payload.source || "rules", note: payload.note }, ...current].slice(0, 6));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No answer came back.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <label className="sr-only" htmlFor="ask">
          Ask about the portfolio
        </label>
        <input id="ask" className="field" value={question} onChange={(event) => setQuestion(event.target.value)} />
        <Button type="submit" disabled={busy}>
          {busy ? "Looking" : "Ask"}
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {PROMPTS.map((prompt) => (
          <button key={prompt} type="button" className="btn rounded-full bg-paper px-3 py-1.5 text-xs" onClick={() => { setQuestion(prompt); void ask(prompt); }}>
            {prompt}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-off-track">{error}</p> : null}
      <div className="space-y-3">
        {turns.length === 0 ? <p className="text-sm text-muted">Ask a question to see an answer here.</p> : null}
        {turns.map((turn) => (
          <article key={`${turn.question}-${turn.answer.slice(0, 24)}`} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm text-muted">{turn.question}</p>
            <p className="mt-2">{turn.answer}</p>
            <p className="mt-2 text-xs text-muted">
              {turn.source === "gemini" ? "Answered with Gemini" : turn.source === "groq" ? "Answered with Groq" : turn.source === "openai" ? "Answered with OpenAI" : "Answered from the rules"}
            </p>
            {turn.note ? <p className="mt-1 text-xs text-muted">{turn.note}</p> : null}
          </article>
        ))}
      </div>
    </div>
  );
}
