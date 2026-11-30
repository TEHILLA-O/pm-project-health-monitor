"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CHANNEL_LABEL } from "@/lib/labels";
import type { Draft, DraftChannel } from "@/lib/types";

export function DraftList({ drafts, locked = null }: { drafts: Draft[]; locked?: string | null }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  async function act(id: string, action: "approve" | "discard") {
    setPendingId(id);
    setNote("");
    try {
      const response = await fetch(`/api/drafts/${id}/${action}`, { method: "POST" });
      const payload = (await response.json()) as { draft?: Draft; error?: string };
      if (!response.ok) throw new Error(payload.error || "The draft could not be updated.");
      setNote(payload.draft?.resultNote || "Updated.");
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The draft could not be updated.");
    } finally {
      setPendingId(null);
    }
  }

  if (drafts.length === 0) {
    return <p className="text-sm text-muted">No drafts yet. Run the daily review and a Slack note will wait here for approval.</p>;
  }

  return (
    <div className="space-y-3">
      {drafts.map((draft) => (
        <article key={draft.id} className="rounded-2xl border border-line bg-paper/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              {CHANNEL_LABEL[draft.channel]} · {draft.subject}
            </p>
            <p className="text-xs text-muted">{draft.status === "pending" ? "Waiting" : draft.status === "approved" ? "Approved and held" : draft.status === "sent" ? "Sent" : draft.status === "failed" ? "Failed" : "Discarded"}</p>
          </div>
          <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap font-sans text-sm text-ink/90">{draft.body}</pre>
          {draft.resultNote ? <p className="mt-3 text-sm text-muted">{draft.resultNote}</p> : null}
          {draft.status === "pending" ? (
            <div className="mt-3 flex gap-2">
              <Button type="button" disabled={Boolean(locked) || pendingId === draft.id} onClick={() => act(draft.id, "approve")}>
                Approve
              </Button>
              <Button type="button" tone="quiet" disabled={Boolean(locked) || pendingId === draft.id} onClick={() => act(draft.id, "discard")}>
                Discard
              </Button>
              {locked ? <p className="self-center text-sm text-muted">{locked}</p> : null}
            </div>
          ) : null}
        </article>
      ))}
      {note ? (
        <p className="text-sm text-muted" role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}

export function PrepareDraft({ channel, locked = null }: { channel: DraftChannel; locked?: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function create() {
    setBusy(true);
    setNote("");
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || "The draft could not be prepared.");
      setNote(`${CHANNEL_LABEL[channel]} draft is waiting for approval.`);
      router.refresh();
    } catch (error) {
      setNote(error instanceof Error ? error.message : "The draft could not be prepared.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" tone="quiet" disabled={Boolean(locked) || busy} onClick={create}>
        {busy ? "Preparing" : `Prepare ${CHANNEL_LABEL[channel]} draft`}
      </Button>
      {locked ? <p className="text-sm text-muted">{locked}</p> : null}
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </div>
  );
}
