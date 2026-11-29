"use client";

import { useEffect, useState, useTransition } from "react";
import { ChevronDown, ListChecks, Plus, Trash2 } from "lucide-react";
import type { WeeklyReport } from "@/lib/types";
import { publishReport, removeReport, saveReport, suggestReport } from "@/app/[slug]/actions";
import { weekLabel, currentWeekStart } from "@/components/client/weeks";
import { formatDate } from "@/components/client/format";

type Fields = Pick<WeeklyReport, "summary" | "done" | "in_progress" | "needs_from_client" | "next_week">;

const FIELDS: { key: keyof Fields; label: string; hint: string; rows: number }[] = [
  { key: "summary", label: "Summary", hint: "One or two sentences on how the week went.", rows: 3 },
  { key: "done", label: "Done this week", hint: "One item per line, starting with \"- \".", rows: 5 },
  { key: "in_progress", label: "In progress", hint: "One item per line.", rows: 4 },
  { key: "needs_from_client", label: "What we need from the client", hint: "Highlighted on the client page. Leave empty if nothing.", rows: 3 },
  { key: "next_week", label: "Next week", hint: "One item per line.", rows: 3 },
];

function mondayOf(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function WeeklyReports({ slug, reports, clientHref }: { slug: string; reports: WeeklyReport[]; clientHref: string }) {
  const thisWeek = currentWeekStart();
  const [openId, setOpenId] = useState<string | null>(reports.find((r) => r.week_start === thisWeek)?.id ?? null);
  const [otherWeek, setOtherWeek] = useState("");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const hasThisWeek = reports.some((r) => r.week_start === thisWeek);

  const create = (week: string) =>
    start(async () => {
      const suggestion = await suggestReport(slug, week);
      const res = await saveReport(slug, { week_start: week, ...(suggestion.ok ? suggestion.data : {}) });
      if (res.ok) {
        setOpenId(res.data ?? null);
        setErr(null);
        setOtherWeek("");
      } else setErr(res.error);
    });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end gap-3">
        {!hasThisWeek && (
          <button className="btn-primary" disabled={pending} onClick={() => create(thisWeek)}>
            <Plus size={15} /> {pending ? "Creating..." : `Start report for ${weekLabel(thisWeek).replace("Week of ", "week of ")}`}
          </button>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (otherWeek) create(mondayOf(otherWeek));
          }}
        >
          <label>
            <span className="text-xs text-ink-3">{hasThisWeek ? "Start a report for week of" : "Or another week"}</span>
            <input type="date" className="input mt-1 w-[170px] [color-scheme:dark]" value={otherWeek} onChange={(e) => setOtherWeek(e.target.value)} />
          </label>
          <button className="btn-secondary" disabled={pending || !otherWeek}>
            Create
          </button>
        </form>
      </div>
      {err && <p className="text-sm text-danger">{err}</p>}

      {reports.length === 0 ? (
        <div className="panel text-sm leading-relaxed text-ink-2">
          No reports yet. Starting one fills &quot;Done&quot; and &quot;In progress&quot; from the board, so you only need to edit.
        </div>
      ) : (
        <ul className="divide-y divide-line border border-line bg-surface/80">
          {reports.map((r) => (
            <ReportRow
              key={r.id}
              slug={slug}
              report={r}
              open={openId === r.id}
              onToggle={() => setOpenId(openId === r.id ? null : r.id)}
              clientHref={clientHref}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReportRow({
  slug,
  report,
  open,
  onToggle,
  clientHref,
}: {
  slug: string;
  report: WeeklyReport;
  open: boolean;
  onToggle: () => void;
  clientHref: string;
}) {
  const initial: Fields = {
    summary: report.summary,
    done: report.done,
    in_progress: report.in_progress,
    needs_from_client: report.needs_from_client,
    next_week: report.next_week,
  };
  const [v, setV] = useState<Fields>(initial);
  const [saved, setSaved] = useState<Fields>(initial);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const published = report.status === "published";
  const dirty = FIELDS.some((f) => v[f.key] !== saved[f.key]);

  useEffect(() => {
    const next = {
      summary: report.summary,
      done: report.done,
      in_progress: report.in_progress,
      needs_from_client: report.needs_from_client,
      next_week: report.next_week,
    };
    setSaved(next);
    setV(next);
  }, [report.summary, report.done, report.in_progress, report.needs_from_client, report.next_week]);

  const save = (then?: () => Promise<{ ok: boolean; error?: string }>, okText = "Draft saved") =>
    start(async () => {
      if (dirty) {
        const res = await saveReport(slug, { week_start: report.week_start, ...v });
        if (!res.ok) return setMsg({ tone: "err", text: res.error });
        setSaved(v);
      }
      if (then) {
        const res = await then();
        if (!res.ok) return setMsg({ tone: "err", text: res.error ?? "Something went wrong" });
      }
      setMsg({ tone: "ok", text: okText });
    });

  const fillFromBoard = () =>
    start(async () => {
      const res = await suggestReport(slug, report.week_start);
      if (!res.ok || !res.data) return setMsg({ tone: "err", text: res.ok ? "Nothing to pull" : res.error });
      setV({ ...v, done: res.data.done || v.done, in_progress: res.data.in_progress || v.in_progress });
      setMsg({ tone: "ok", text: "Pulled from the board. Review, then save." });
    });

  return (
    <li>
      <button className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-2" onClick={onToggle} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{weekLabel(report.week_start)}</span>
          <span className="mt-0.5 block text-xs text-ink-4">
            {published && report.published_at ? `Published ${formatDate(report.published_at)}` : `Last edited ${formatDate(report.updated_at)}`}
            {report.updated_by === "ai" ? " by AI" : ""}
          </span>
        </span>
        <span className={`tag ${published ? "border-blue/50 bg-blue/10 text-blue" : "border-line-strong text-ink-2"}`}>
          {published ? "Published" : "Draft"}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-ink-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-line px-5 py-6 sm:px-6">
          {published && (
            <p className="mb-5 border-l-2 border-blue pl-3 text-sm text-ink-2">
              The client can see this report.{" "}
              <a href={`${clientHref}?tab=updates`} target="_blank" rel="noreferrer" className="text-ink underline underline-offset-2">
                View as client
              </a>
            </p>
          )}
          <div className="space-y-5">
            {FIELDS.map((f) => (
              <label key={f.key} className="block">
                <span className={`text-sm font-medium ${f.key === "needs_from_client" ? "text-orange" : "text-ink-2"}`}>{f.label}</span>
                <span className="ml-2 text-xs text-ink-4">{f.hint}</span>
                <textarea
                  rows={f.rows}
                  className="input mt-1.5 resize-y leading-relaxed"
                  value={v[f.key]}
                  onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
                />
              </label>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            {published ? (
              <>
                <button className="btn-primary" disabled={pending || !dirty} onClick={() => save(undefined, "Changes published")}>
                  {pending ? "Saving..." : "Save changes"}
                </button>
                <button className="btn-secondary" disabled={pending} onClick={() => save(() => publishReport(slug, report.id, false), "Moved back to draft")}>
                  Unpublish
                </button>
              </>
            ) : (
              <>
                <button className="btn-primary" disabled={pending} onClick={() => save(() => publishReport(slug, report.id, true), "Published")}>
                  {pending ? "Saving..." : "Publish to client"}
                </button>
                <button className="btn-secondary" disabled={pending || !dirty} onClick={() => save()}>
                  Save draft
                </button>
              </>
            )}
            <button className="btn-ghost" disabled={pending} onClick={fillFromBoard}>
              <ListChecks size={15} /> Pull from board
            </button>
            <span className="flex-1" />
            {msg && <span className={`text-sm ${msg.tone === "err" ? "text-danger" : "text-ink-3"}`}>{msg.text}</span>}
            {asking ? (
              <span className="inline-flex items-center gap-1 text-xs">
                <span className="text-ink-3">Delete report?</span>
                <button className="btn-ghost text-danger" onClick={() => start(async () => void (await removeReport(slug, report.id)))}>
                  Yes
                </button>
                <button className="btn-ghost" onClick={() => setAsking(false)}>
                  No
                </button>
              </span>
            ) : (
              <button className="btn-ghost" onClick={() => setAsking(true)} aria-label="Delete report">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
