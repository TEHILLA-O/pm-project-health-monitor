"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertChip, StatusPill } from "@/components/status-pill";
import { Hint } from "@/components/ui/tooltip";
import type { HealthStatus } from "@/lib/types";

export interface BoardRow {
  projectId: string;
  name: string;
  client: string;
  score: number;
  status: HealthStatus;
  progress: number;
  tasksLabel: string;
  dueLabel: string;
  alerts: string[];
  ownerName: string;
  topReason: string;
}

const FILTERS: { id: "all" | HealthStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "on_track", label: "On track" },
  { id: "at_risk", label: "At risk" },
  { id: "off_track", label: "Off track" },
];

function barColor(status: HealthStatus) {
  if (status === "on_track") return "bg-on-track";
  if (status === "at_risk") return "bg-at-risk";
  return "bg-off-track";
}

export function ProjectBoard({ rows }: { rows: BoardRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesFilter = filter === "all" || row.status === filter;
      const matchesQuery = !needle || `${row.name} ${row.client} ${row.ownerName}`.toLowerCase().includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [rows, query, filter]);

  return (
    <section className="rounded-card border border-line bg-surface shadow-card">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-4 md:flex-row md:items-center md:justify-between md:px-5">
        <div>
          <h2 className="font-display text-2xl">Project tracker</h2>
          <p className="text-sm text-muted">{visible.length} shown</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by health">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn rounded-full px-3 py-1.5 text-xs ${filter === item.id ? "bg-navy text-white" : "bg-paper text-ink"}`}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="project-search">
            Search projects
          </label>
          <input
            id="project-search"
            className="field sm:w-48"
            placeholder="Search projects"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted">No project matches that search.</p>
      ) : (
        <>
          <ul className="divide-y divide-line md:hidden">
            {visible.map((row) => (
              <li key={row.projectId}>
                <Link href={`/projects/${row.projectId}`} className="hover-row block px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-sm text-muted">{row.client}</p>
                    </div>
                    <StatusPill status={row.status} />
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper">
                    <div className={`h-full rounded-full ${barColor(row.status)}`} style={{ width: `${row.progress}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-muted">
                    {row.progress} percent · {row.tasksLabel} · due {row.dueLabel}
                  </p>
                  <p className="mt-1 text-sm">{row.topReason}</p>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Project</th>
                  <th className="px-3 py-3 font-medium">Progress</th>
                  <th className="px-3 py-3 font-medium">Tasks</th>
                  <th className="px-3 py-3 font-medium">Due</th>
                  <th className="px-3 py-3 font-medium">Health</th>
                  <th className="px-5 py-3 font-medium">Alerts</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.projectId} className="hover-row border-t border-line">
                    <td className="px-5 py-3">
                      <Link href={`/projects/${row.projectId}`} className="font-medium">
                        {row.name}
                      </Link>
                      <p className="text-muted">{row.client}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-paper" role="progressbar" aria-valuenow={row.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${row.name} progress`}>
                          <div className={`h-full rounded-full ${barColor(row.status)}`} style={{ width: `${row.progress}%` }} />
                        </div>
                        <span>{row.progress}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">{row.tasksLabel}</td>
                    <td className="px-3 py-3">{row.dueLabel}</td>
                    <td className="px-3 py-3">
                      <Hint label={`${row.score}. ${row.topReason}`}>
                        <Link href={`/projects/${row.projectId}`} className="inline-flex">
                          <StatusPill status={row.status} />
                        </Link>
                      </Hint>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.alerts.length === 0 ? <span className="text-muted">Clear</span> : row.alerts.map((alert) => <AlertChip key={alert} label={alert} />)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
