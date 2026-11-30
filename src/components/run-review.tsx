"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RunReview({ channel = "slack", locked = null }: { channel?: "slack" | "email" | "notion"; locked?: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "running" | "ready" | "error">("idle");
  const [note, setNote] = useState("");

  async function run() {
    setState("running");
    setNote("");
    try {
      const response = await fetch("/api/analysis/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ createDraft: true, channel, useAi: true }),
      });
      const payload = (await response.json()) as { headline?: string; error?: string; source?: string; note?: string | null };
      if (!response.ok) throw new Error(payload.error || "The review could not be completed.");
      const writers: Record<string, string> = {
        rules: "Rules wrote the narrative.",
        gemini: "Gemini wrote the narrative.",
        groq: "Groq wrote the narrative.",
        openai: "OpenAI wrote the narrative.",
      };
      const writer = writers[payload.source ?? "rules"] ?? "Rules wrote the narrative.";
      setNote(`${payload.headline ?? "Daily review is ready."} ${writer} ${payload.note ?? "A draft is waiting for approval."}`);
      setState("ready");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The review could not be completed.");
      setState("error");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button type="button" onClick={run} disabled={Boolean(locked) || state === "running"} aria-busy={state === "running"}>
        {state === "running" ? "Reviewing the tracker" : "Run daily review"}
      </Button>
      {locked ? <p className="max-w-sm text-sm text-muted">{locked}</p> : null}
      {note ? (
        <p className={`max-w-sm text-sm ${state === "error" ? "text-off-track" : "text-muted"}`} role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}
