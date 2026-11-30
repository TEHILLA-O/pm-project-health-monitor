import { AssistantPanel } from "@/components/assistant-panel";

export default function AssistantPage() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-4xl">Assistant</h1>
        <p className="mt-2 max-w-xl text-muted">
          Ask about overdue work, bottlenecks, or one project. Answers use the tracker. A model writes them when a key is set. Otherwise the rules answer from the same facts.
        </p>
      </header>
      <AssistantPanel />
    </div>
  );
}
