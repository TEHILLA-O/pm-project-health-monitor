import { STATUS_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";
import type { HealthStatus } from "@/lib/types";

const TONE: Record<HealthStatus, string> = {
  on_track: "bg-on-bg text-on-track",
  at_risk: "bg-risk-bg text-at-risk",
  off_track: "bg-off-bg text-off-track",
};

export function StatusPill({ status }: { status: HealthStatus }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium", TONE[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function AlertChip({ label }: { label: string }) {
  return <span className="inline-flex rounded-full bg-paper px-2 py-0.5 text-xs text-muted">{label}</span>;
}
