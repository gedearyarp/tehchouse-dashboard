"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, MoreHorizontal } from "lucide-react";
import type { Objective, Requirement, RequirementStatus } from "@/lib/types";
import type { ProgressMap } from "@/lib/okr";
import { MemberBadge } from "@/components/MemberBadge";
import { formatRange, groupByObjective } from "@/components/client/format";

export type Owner = { id: string; name: string; color: string | null };

const STATUS_TEXT: Record<RequirementStatus, { client: string; team: string; dot: string }> = {
  draft: { client: "Needs your review", team: "Waiting for client", dot: "bg-orange" },
  revisi: { client: "Changes requested", team: "Changes requested", dot: "bg-danger" },
  confirmed: { client: "Approved", team: "Approved", dot: "bg-blue" },
};

export function StatusText({ status, audience }: { status: RequirementStatus; audience: "client" | "team" }) {
  const s = STATUS_TEXT[status];
  return (
    <span className="inline-flex items-center gap-2 text-sm whitespace-nowrap text-ink-2">
      <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
      {s[audience]}
    </span>
  );
}

/** Thin bar with a percentage; "Not started" when there's nothing to measure. */
function Progress({ value, title }: { value: number | null; title?: string }) {
  if (value === null || value === 0) {
    return (
      <span className="text-sm text-ink-4" title={title}>
        Not started
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2.5" title={title}>
      <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-line-strong" aria-hidden="true">
        <span className={`absolute inset-y-0 left-0 rounded-full ${value >= 100 ? "bg-blue" : "bg-orange"}`} style={{ width: `${value}%` }} />
      </span>
      <span className={`text-sm tabular-nums ${value >= 100 ? "text-blue" : "text-ink-2"}`}>{value}%</span>
    </span>
  );
}

function Owners({ owners }: { owners?: Owner[] }) {
  if (!owners?.length) return null;
  return (
    <span className="flex -space-x-1" title={owners.map((o) => o.name).join(", ")}>
      {owners.slice(0, 4).map((o) => (
        <MemberBadge key={o.id} name={o.name} color={o.color} />
      ))}
    </span>
  );
}

/** Small "more" menu for row actions, so they don't crowd every row. */
export function RowMenu({ label, items }: { label: string; items: { label: string; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="inline-flex h-8 w-8 items-center justify-center text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-1 min-w-[180px] border border-line-strong bg-surface py-1 shadow-xl shadow-black/40">
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-white/[0.06] ${it.danger ? "text-danger" : "text-ink"}`}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Filter = "all" | RequirementStatus;

/**
 * OKRs as a list: each objective (O1, O2) with its key results (KR1, KR2) underneath.
 * Click a key result to open its details. The client and the team pass their own details panel.
 */
export function OkrTable({
  objectives,
  requirements,
  progress,
  owners,
  audience,
  renderDetails,
  renderObjectiveMenu,
  renderObjectiveSlot,
  renderObjectiveFooter,
}: {
  objectives: Objective[];
  requirements: Requirement[];
  progress: ProgressMap;
  /** Team only: people working on each key result, from linked tasks. */
  owners?: Record<string, Owner[]>;
  audience: "client" | "team";
  renderDetails: (kr: Requirement) => React.ReactNode;
  renderObjectiveMenu?: (o: Objective) => React.ReactNode;
  /** Shown under the objective title, e.g. an edit form. */
  renderObjectiveSlot?: (o: Objective) => React.ReactNode;
  renderObjectiveFooter?: (o: Objective) => React.ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const groups = groupByObjective(objectives, requirements);
  const count = (s: RequirementStatus) => requirements.filter((r) => r.status === s).length;
  const filters: { key: Filter; label: string; n: number }[] = [
    { key: "all", label: "All", n: requirements.length },
    { key: "draft", label: audience === "client" ? "Needs your review" : "Waiting for client", n: count("draft") },
    { key: "revisi", label: "Changes requested", n: count("revisi") },
    { key: "confirmed", label: "Approved", n: count("confirmed") },
  ];
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const withOwners = !!owners;
  // Title | owners | progress | status
  const cols = withOwners ? "md:grid-cols-[minmax(0,1fr)_88px_128px_170px]" : "md:grid-cols-[minmax(0,1fr)_128px_170px]";
  const allOpen = requirements.length > 0 && requirements.every((r) => open.has(r.id));

  return (
    <div>
      <div className="no-print mb-5 flex items-center gap-x-1 overflow-x-auto border-b border-line whitespace-nowrap">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors ${
              filter === f.key ? "border-orange text-ink" : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {f.label}
            <span className={`ml-1.5 tabular-nums ${filter === f.key ? "text-ink-2" : "text-ink-4"}`}>{f.n}</span>
          </button>
        ))}
        <span className="flex-1" />
        <button
          className="px-2 py-2.5 text-sm text-ink-3 hover:text-ink"
          onClick={() => setOpen(allOpen ? new Set() : new Set(requirements.map((r) => r.id)))}
        >
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>

      {filter !== "all" && !groups.some((g) => g.items.some((k) => k.status === filter)) && (
        <p className="border border-dashed border-line p-6 text-sm text-ink-3">Nothing here right now.</p>
      )}

      <div className="space-y-6">
        {groups.map((g, gi) => {
          const o = g.objective;
          const key = o?.id ?? "loose";
          const items = filter === "all" ? g.items : g.items.filter((k) => k.status === filter);
          if (filter !== "all" && items.length === 0) return null;
          const isCollapsed = collapsed.has(key);
          const range = o ? formatRange(o.start_date, o.end_date) : null;
          const value = o ? (progress.objective[o.id]?.value ?? null) : null;
          const objOwners = withOwners
            ? Array.from(new Map(g.items.flatMap((k) => owners?.[k.id] ?? []).map((p) => [p.id, p])).values())
            : undefined;

          return (
            <section key={key} className="border border-line bg-surface/80" aria-labelledby={`obj-${key}`}>
              {/* Objective */}
              <div className="flex items-start gap-3 px-4 py-4 sm:px-5">
                <button
                  onClick={() => setCollapsed((c) => toggle(c, key))}
                  aria-expanded={!isCollapsed}
                  aria-label={isCollapsed ? "Show key results" : "Hide key results"}
                  className="mt-1 text-ink-3 hover:text-ink"
                >
                  <ChevronRight size={18} className={`transition-transform ${isCollapsed ? "" : "rotate-90"}`} />
                </button>
                <div className={`grid min-w-0 flex-1 gap-x-6 gap-y-2 ${cols}`}>
                  <div className="min-w-0">
                    <h2 id={`obj-${key}`} className="font-heading text-lg leading-snug font-semibold text-ink">
                      <span className="mr-2 text-orange">O{gi + 1}</span>
                      {g.title}
                    </h2>
                    {o?.description && <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-ink-3">{o.description}</p>}
                    {range && <p className="mt-1.5 text-xs text-ink-3">{range}</p>}
                    {o && renderObjectiveSlot?.(o)}
                  </div>
                  {withOwners && (
                    <div className="hidden md:block md:pt-1">
                      <Owners owners={objOwners} />
                    </div>
                  )}
                  <div className="md:pt-1">
                    <Progress value={value} />
                  </div>
                  <div className="hidden md:block" />
                </div>
                {o && renderObjectiveMenu && <div className="-mt-0.5 -mr-1">{renderObjectiveMenu(o)}</div>}
              </div>

              {/* Key results */}
              {!isCollapsed && (
                <ul className="border-t border-line">
                  {items.map((kr) => {
                    const index = g.items.indexOf(kr) + 1;
                    const isOpen = open.has(kr.id);
                    const p = progress.kr[kr.id];
                    const progressTitle = p ? (p.manual ? "Set by hand" : p.total ? `${p.done} of ${p.total} tasks done` : "No tasks linked yet") : undefined;
                    return (
                      <li key={kr.id} className="border-b border-line last:border-b-0">
                        <button
                          className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] sm:px-5 ${isOpen ? "bg-white/[0.03]" : ""}`}
                          onClick={() => setOpen((s) => toggle(s, kr.id))}
                          aria-expanded={isOpen}
                        >
                          <ChevronRight size={16} className={`mt-0.5 shrink-0 text-ink-4 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                          <span className={`grid min-w-0 flex-1 gap-x-6 gap-y-1.5 ${cols}`}>
                            <span className="min-w-0 text-[15px] leading-snug text-ink">
                              <span className="mr-2 text-sm font-medium text-ink-3">KR{index}</span>
                              {kr.title}
                            </span>
                            {withOwners && (
                              <span className="hidden md:block">
                                <Owners owners={owners?.[kr.id]} />
                              </span>
                            )}
                            <span className="flex flex-wrap items-center gap-x-5 gap-y-1 md:contents">
                              <span>
                                <Progress value={p?.value ?? null} title={progressTitle} />
                              </span>
                              <span>
                                <StatusText status={kr.status} audience={audience} />
                              </span>
                            </span>
                          </span>
                        </button>
                        {/* Closed details still print, so the PDF has the full scope. */}
                        <div className={`px-4 pb-5 sm:px-5 ${isOpen ? "bg-white/[0.03]" : "hidden print:block"}`}>
                          <div className="ml-7">{renderDetails(kr)}</div>
                        </div>
                      </li>
                    );
                  })}
                  {o && renderObjectiveFooter && filter === "all" && <li className="px-4 py-2 sm:px-5">{renderObjectiveFooter(o)}</li>}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
