"use client";

import { useState, useTransition } from "react";
import { CalendarDays, Pencil } from "lucide-react";
import type { Objective } from "@/lib/types";
import type { ProgressMap } from "@/lib/okr";
import { saveObjective } from "@/app/[slug]/actions";
import { formatRange } from "@/components/client/format";

const DAY = 86_400_000;
const toDay = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY);
const fromDay = (d: number) => new Date(d * DAY);
const todayDay = () => {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
};

type Tick = { day: number; label: string; major: boolean };

/** Month ticks for long spans, Monday ticks for spans up to about four months. */
function ticks(start: number, end: number): Tick[] {
  const out: Tick[] = [];
  if (end - start <= 120) {
    let d = start;
    while (fromDay(d).getUTCDay() !== 1) d++;
    for (; d <= end; d += 7) {
      const date = fromDay(d);
      out.push({ day: d, label: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), major: date.getUTCDate() <= 7 });
    }
  } else {
    const s = fromDay(start);
    let y = s.getUTCFullYear();
    let m = s.getUTCMonth();
    for (;;) {
      const d = Math.floor(Date.UTC(y, m, 1) / DAY);
      if (d > end) break;
      if (d >= start) out.push({ day: d, label: fromDay(d).toLocaleDateString("en-GB", { month: "short", year: m === 0 ? "numeric" : undefined, timeZone: "UTC" }), major: m === 0 });
      m++;
      if (m === 12) {
        m = 0;
        y++;
      }
    }
  }
  return out;
}

export function Timeline({
  slug,
  objectives,
  progress,
  editable = false,
}: {
  slug: string;
  objectives: Objective[];
  progress: ProgressMap;
  /** Team view: dates can be changed right on the timeline. */
  editable?: boolean;
}) {
  const dated = objectives.filter((o) => o.start_date || o.end_date);
  const undated = objectives.filter((o) => !o.start_date && !o.end_date);
  const today = todayDay();

  if (objectives.length === 0) {
    return (
      <div className="panel text-sm leading-relaxed text-ink-2">
        {editable ? "Add objectives in the OKRs tab, then give them dates to see them here." : "The timeline appears once our team has planned the objectives."}
      </div>
    );
  }

  let start = Math.min(...dated.map((o) => toDay((o.start_date ?? o.end_date)!)));
  let end = Math.max(...dated.map((o) => toDay((o.end_date ?? o.start_date)!)));
  if (!dated.length) start = end = today;
  // Pad to whole months so the grid reads cleanly, and keep today visible when it's close.
  if (today >= start - 30 && today <= end + 30) {
    start = Math.min(start, today);
    end = Math.max(end, today);
  }
  if (end - start <= 120) {
    // Short projects: pad to whole weeks (Monday to Sunday) with a few days of air.
    start -= 3;
    while (fromDay(start).getUTCDay() !== 1) start--;
    end += 3;
    while (fromDay(end).getUTCDay() !== 0) end++;
  } else {
    const s = fromDay(start);
    start = Math.floor(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), 1) / DAY);
    const e = fromDay(end);
    end = Math.floor(Date.UTC(e.getUTCFullYear(), e.getUTCMonth() + 1, 0) / DAY);
  }
  const span = end - start + 1;
  const pct = (d: number) => ((d - start) / span) * 100;
  const marks = ticks(start, end);
  const showToday = today >= start && today <= end;

  return (
    <div className="space-y-10">
      {dated.length > 0 && (
        <div className="overflow-x-auto border border-line bg-surface/80">
          <div className="min-w-[680px] sm:min-w-[760px]">
            {/* Header */}
            <div className="grid grid-cols-[150px_minmax(0,1fr)] sm:grid-cols-[240px_minmax(0,1fr)] border-b border-line">
              <div className="sticky left-0 z-20 bg-surface px-4 py-3 text-xs text-ink-3">Objective</div>
              <div className="relative h-14">
                {marks.map((t) => (
                  <span
                    key={t.day}
                    className={`absolute top-2.5 pl-1.5 text-xs whitespace-nowrap ${t.major ? "text-ink-2" : "text-ink-4"}`}
                    style={{ left: `${pct(t.day)}%` }}
                  >
                    {t.label}
                  </span>
                ))}
                {showToday && (
                  <span className="absolute bottom-1.5 -translate-x-1/2 bg-orange px-1.5 py-0.5 font-mono text-[10px] leading-none text-bg" style={{ left: `${pct(today + 0.5)}%` }}>
                    Today
                  </span>
                )}
              </div>
            </div>

            {/* Rows */}
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 right-0 left-[150px] sm:left-[240px]" aria-hidden="true">
                {marks.map((t) => (
                  <span key={t.day} className={`absolute inset-y-0 w-px ${t.major ? "bg-line-strong" : "bg-line"}`} style={{ left: `${pct(t.day)}%` }} />
                ))}
                {showToday && <span className="absolute inset-y-0 w-px bg-orange" style={{ left: `${pct(today + 0.5)}%` }} />}
              </div>
              {dated.map((o) => (
                <Row key={o.id} slug={slug} objective={o} value={progress.objective[o.id]?.value ?? null} pct={pct} today={today} editable={editable} />
              ))}
            </div>
          </div>
        </div>
      )}

      {undated.length > 0 && (
        <section>
          <h2 className="mb-3 font-heading text-lg font-semibold">Not scheduled yet</h2>
          <div className="divide-y divide-line border border-line bg-surface/80">
            {undated.map((o) => (
              <UndatedRow key={o.id} slug={slug} objective={o} editable={editable} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Row({
  slug,
  objective: o,
  value,
  pct,
  today,
  editable,
}: {
  slug: string;
  objective: Objective;
  value: number | null;
  pct: (d: number) => number;
  today: number;
  editable: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const from = toDay((o.start_date ?? o.end_date)!);
  const to = toDay((o.end_date ?? o.start_date)!);
  const milestone = !o.start_date || !o.end_date;
  const done = value === 100;
  const overdue = !done && to < today;
  const left = pct(from);
  const width = Math.max(pct(to + 1) - left, 0.8);

  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] sm:grid-cols-[240px_minmax(0,1fr)] border-b border-line last:border-b-0">
      <div className="sticky left-0 z-10 bg-surface px-3 py-3 sm:px-4">
        <p className="text-sm leading-snug font-medium text-ink">{o.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-3">
          <span>{formatRange(o.start_date, o.end_date)}</span>
          {value !== null && <span className={done ? "text-blue" : "text-ink-2"}>{value}%</span>}
          {overdue && <span className="text-danger">Past end date</span>}
        </p>
        {editable && !editing && (
          <button className="btn-ghost mt-1 -ml-2 text-xs" onClick={() => setEditing(true)}>
            <Pencil size={12} /> Dates
          </button>
        )}
        {editing && <DatesForm slug={slug} objective={o} onDone={() => setEditing(false)} />}
      </div>
      <div className="relative min-h-[64px]">
        {milestone ? (
          <span
            className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 ${done ? "bg-blue" : "bg-orange"}`}
            style={{ left: `${pct(from + 0.5)}%` }}
            title={formatRange(o.start_date, o.end_date) ?? undefined}
          />
        ) : (
          <div
            className={`absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden border ${overdue ? "border-danger/70" : done ? "border-blue/60" : "border-line-strong"} bg-surface-2`}
            style={{ left: `${left}%`, width: `${width}%` }}
            title={`${o.title}: ${formatRange(o.start_date, o.end_date)}${value !== null ? `, ${value}%` : ""}`}
          >
            <div className={`h-full ${done ? "bg-blue/70" : "bg-orange/70"}`} style={{ width: `${value ?? 0}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

function UndatedRow({ slug, objective, editable }: { slug: string; objective: Objective; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <p className="min-w-0 flex-1 text-sm text-ink">{objective.title}</p>
      {editable &&
        (editing ? (
          <DatesForm slug={slug} objective={objective} onDone={() => setEditing(false)} />
        ) : (
          <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
            <CalendarDays size={13} /> Set dates
          </button>
        ))}
    </div>
  );
}

function DatesForm({ slug, objective, onDone }: { slug: string; objective: Objective; onDone: () => void }) {
  const [start, setStart] = useState(objective.start_date ?? "");
  const [end, setEnd] = useState(objective.end_date ?? "");
  const [pending, run] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const res = await saveObjective(slug, { id: objective.id, start_date: start || null, end_date: end || null });
          if (res.ok) onDone();
          else setErr(res.error);
        });
      }}
    >
      <div className="flex flex-wrap gap-2">
        <label className="text-xs text-ink-3">
          Start
          <input type="date" className="input mt-1 py-1.5 text-sm [color-scheme:dark]" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="text-xs text-ink-3">
          End
          <input type="date" className="input mt-1 py-1.5 text-sm [color-scheme:dark]" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <div className="flex gap-2">
        <button className="btn-primary py-1.5 text-sm" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </button>
        <button type="button" className="btn-ghost text-sm" onClick={onDone}>
          Cancel
        </button>
      </div>
      {err && <p className="text-xs text-danger">{err}</p>}
    </form>
  );
}
