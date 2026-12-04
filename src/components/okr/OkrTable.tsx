"use client";

import { useState } from "react";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import type { Objective, Requirement } from "@/lib/types";
import type { ProgressMap } from "@/lib/okr";
import { MemberBadge } from "@/components/MemberBadge";
import { formatRange, groupByObjective } from "@/components/client/format";

export type Owner = { id: string; name: string; color: string | null };

/** Google-style score: 0.0 to 1.0. */
export function ScoreChip({ value, title }: { value: number | null; title?: string }) {
  if (value === null) {
    return (
      <span className="inline-flex h-7 min-w-[46px] items-center justify-center border border-line-strong px-2 font-mono text-xs text-ink-4" title={title ?? "Nothing to measure yet"}>
        0.0
      </span>
    );
  }
  const score = (value / 100).toFixed(1);
  const tone = value >= 100 ? "border-blue/50 bg-blue/15 text-blue" : value > 0 ? "border-orange/40 bg-orange/10 text-orange" : "border-line-strong text-ink-3";
  return (
    <span className={`inline-flex h-7 min-w-[46px] items-center justify-center border px-2 font-mono text-xs ${tone}`} title={title ?? `${value}% done`}>
      {score}
    </span>
  );
}

function Owners({ owners }: { owners?: Owner[] }) {
  if (!owners?.length) return <span className="text-xs text-ink-4">None yet</span>;
  return (
    <span className="flex items-center gap-2" title={owners.map((o) => o.name).join(", ")}>
      <span className="flex -space-x-1">
        {owners.slice(0, 4).map((o) => (
          <MemberBadge key={o.id} name={o.name} color={o.color} />
        ))}
      </span>
      {owners.length === 1 && <span className="truncate text-xs text-ink-2">{owners[0].name.split(" ")[0]}</span>}
      {owners.length > 4 && <span className="text-xs text-ink-4">+{owners.length - 4}</span>}
    </span>
  );
}

/**
 * OKRs as a table: O1 with KR1, KR2 under it, a score per row, and details that open per key result.
 * The client and the team pass their own status cells and detail panels.
 */
export function OkrTable({
  objectives,
  requirements,
  progress,
  owners,
  renderStatus,
  renderDetails,
  renderObjectiveActions,
  renderObjectiveFooter,
  statusLabel = "Status",
  openIds,
}: {
  objectives: Objective[];
  requirements: Requirement[];
  progress: ProgressMap;
  /** Team only: people working on each key result, from linked tasks. */
  owners?: Record<string, Owner[]>;
  renderStatus: (kr: Requirement, toggle: () => void, open: boolean) => React.ReactNode;
  renderDetails: (kr: Requirement) => React.ReactNode;
  renderObjectiveActions?: (o: Objective) => React.ReactNode;
  renderObjectiveFooter?: (o: Objective) => React.ReactNode;
  statusLabel?: string;
  /** Key results open on first render, e.g. ones waiting for review. */
  openIds?: string[];
}) {
  const groups = groupByObjective(objectives, requirements);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set(openIds ?? []));
  const withOwners = !!owners;
  const cols = withOwners
    ? "md:grid-cols-[64px_minmax(0,1fr)_150px_64px_150px]"
    : "md:grid-cols-[64px_minmax(0,1fr)_64px_150px]";

  const toggleSet = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const allOpen = requirements.length > 0 && requirements.every((r) => open.has(r.id));

  return (
    <div>
      <div className="mb-3 flex items-center justify-end">
        <button
          className="btn-ghost text-sm"
          onClick={() => {
            setCollapsed(new Set());
            setOpen(allOpen ? new Set() : new Set(requirements.map((r) => r.id)));
          }}
        >
          {allOpen ? <ChevronsDownUp size={15} /> : <ChevronsUpDown size={15} />}
          {allOpen ? "Hide all details" : "Show all details"}
        </button>
      </div>

      <div className="border border-line bg-surface/80">
        {/* Column headings */}
        <div className={`hidden border-b border-line px-4 py-3 text-xs text-ink-3 md:grid md:gap-4 ${cols}`}>
          <span />
          <span>Objectives / Key results</span>
          {withOwners && <span>Owners</span>}
          <span>Score</span>
          <span>{statusLabel}</span>
        </div>

        {groups.map((g, gi) => {
          const o = g.objective;
          const key = o?.id ?? "loose";
          const isCollapsed = collapsed.has(key);
          const range = o ? formatRange(o.start_date, o.end_date) : null;
          const objOwners = withOwners
            ? Array.from(new Map(g.items.flatMap((k) => owners?.[k.id] ?? []).map((p) => [p.id, p])).values())
            : undefined;
          return (
            <section key={key} className="border-b border-line last:border-b-0" aria-labelledby={`obj-${key}`}>
              {/* Objective row */}
              <div className={`grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 gap-y-3 bg-surface-2/70 px-4 py-4 md:gap-4 ${cols}`}>
                <button
                  className="flex items-start gap-1.5 pt-0.5 text-left text-ink-3 hover:text-ink"
                  onClick={() => setCollapsed((c) => toggleSet(c, key))}
                  aria-expanded={!isCollapsed}
                  aria-label={isCollapsed ? `Show key results for ${g.title}` : `Hide key results for ${g.title}`}
                >
                  <ChevronDown size={16} className={`mt-0.5 shrink-0 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
                  <span className="font-heading text-sm font-bold tracking-wide text-ink">{o ? `O${gi + 1}` : "O"}</span>
                </button>
                <div className="min-w-0">
                  <h2 id={`obj-${key}`} className="font-heading text-lg leading-snug font-semibold text-ink">
                    {g.title}
                  </h2>
                  {o?.description && <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-ink-3">{o.description}</p>}
                  <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-ink-4">
                    <span>
                      {g.items.length} key result{g.items.length === 1 ? "" : "s"}
                    </span>
                    {range && <span className="text-ink-3">{range}</span>}
                  </p>
                  {o && renderObjectiveActions && <div className="mt-2">{renderObjectiveActions(o)}</div>}
                </div>
                <div className="col-span-2 flex flex-wrap items-center gap-3 md:contents">
                  {withOwners && (
                    <div className="md:pt-0.5">
                      <Owners owners={objOwners} />
                    </div>
                  )}
                  <div className="md:pt-0.5">
                    <ScoreChip value={o ? (progress.objective[o.id]?.value ?? null) : null} />
                  </div>
                  <span className="hidden md:block" />
                </div>
              </div>

              {/* Key result rows */}
              {!isCollapsed && (
                <div className="divide-y divide-line">
                  {g.items.map((kr, ki) => {
                    const isOpen = open.has(kr.id);
                    const toggle = () => setOpen((s) => toggleSet(s, kr.id));
                    const p = progress.kr[kr.id];
                    return (
                      <article key={kr.id} className="px-4 py-4">
                        <div className={`grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 gap-y-3 md:gap-4 ${cols}`}>
                          <span className="pt-0.5 pl-1.5 font-heading text-sm font-semibold tracking-wide text-ink-3 md:pl-[22px]">KR{ki + 1}</span>
                          <div className="min-w-0">
                            <h3 className="text-[15px] leading-snug font-medium text-ink">{kr.title}</h3>
                            <button className="mt-1.5 inline-flex items-center gap-1 text-xs text-ink-3 hover:text-ink" onClick={toggle} aria-expanded={isOpen}>
                              <ChevronDown size={13} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                              {isOpen ? "Hide details" : "Show details"}
                            </button>
                          </div>
                          <div className="col-span-2 flex flex-wrap items-center gap-3 md:contents">
                            {withOwners && (
                              <div className="md:pt-0.5">
                                <Owners owners={owners?.[kr.id]} />
                              </div>
                            )}
                            <div className="md:pt-0.5">
                              <ScoreChip
                                value={p?.value ?? null}
                                title={p ? (p.manual ? `${p.value}%, set by hand` : p.total ? `${p.done} of ${p.total} linked tasks done` : "No linked tasks yet") : undefined}
                              />
                            </div>
                            <div className="md:pt-0.5">{renderStatus(kr, toggle, isOpen)}</div>
                          </div>
                        </div>
                        {/* Closed details still print, so the PDF has the full scope. */}
                        <div className={`mt-4 md:ml-[80px] ${isOpen ? "" : "hidden print:block"}`}>{renderDetails(kr)}</div>
                      </article>
                    );
                  })}
                  {o && renderObjectiveFooter && <div className="px-4 py-3 md:pl-[100px]">{renderObjectiveFooter(o)}</div>}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
