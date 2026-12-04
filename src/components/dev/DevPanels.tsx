"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { saveMeeting, type ActionResult } from "@/app/[slug]/actions";
import { formatDate } from "@/components/client/format";

export function useAction() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setErr(null);
        onOk?.();
      } else setErr(res.error);
    });
  return { pending, err, run };
}

/** Delete button with inline confirmation, no browser dialog. */
export function DeleteButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <span className="inline-flex items-center gap-1 text-xs">
        <span className="text-ink-3">Delete?</span>
        <button className="btn-ghost text-danger" disabled={disabled} onClick={onConfirm}>
          Yes
        </button>
        <button className="btn-ghost" onClick={() => setAsking(false)}>
          Cancel
        </button>
      </span>
    );
  }
  return (
    <button className="btn-ghost text-xs" onClick={() => setAsking(true)} aria-label="Delete">
      <Trash2 size={14} />
    </button>
  );
}

// ---------- Meetings ----------

export function DevMeetings({ slug, meetings }: { slug: string; meetings: Meeting[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [v, setV] = useState({ title: "", meeting_date: today, transcript: "" });
  const [open, setOpen] = useState<string | null>(null);
  const { pending, err, run } = useAction();

  return (
    <div className="space-y-12">
      <form
        className="border border-line-strong bg-surface p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveMeeting(slug, v), () => setV({ title: "", meeting_date: today, transcript: "" }));
        }}
      >
        <p className="label-mono">[ New meeting ]</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="sm:col-span-2">
            <span className="text-sm font-medium text-ink-2">Title</span>
            <input className="input mt-1.5" placeholder="e.g. Kickoff with the directors" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required />
          </label>
          <label>
            <span className="text-sm font-medium text-ink-2">Date</span>
            <input type="date" className="input mt-1.5 [color-scheme:dark]" value={v.meeting_date} onChange={(e) => setV({ ...v, meeting_date: e.target.value })} />
          </label>
        </div>
        <label className="mt-4 block">
          <span className="text-sm font-medium text-ink-2">Transcript or notes</span>
          <textarea rows={10} className="input mt-1.5 resize-y font-mono text-xs leading-relaxed" value={v.transcript} onChange={(e) => setV({ ...v, transcript: e.target.value })} required />
        </label>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={pending}>
            {pending ? "Saving..." : "Save meeting"}
          </button>
          {err && <span className="text-sm text-danger">{err}</span>}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-ink-4">
          After saving, ask Claude: &quot;read the latest meeting in this workspace and update the PRD, questions, and onboarding&quot;.
        </p>
      </form>

      <section>
        <h2 className="mb-4 font-heading text-xl font-semibold">Past meetings</h2>
        {meetings.length === 0 ? (
          <p className="panel text-sm text-ink-3">No meetings saved yet.</p>
        ) : (
          <ul className="divide-y divide-line border border-line bg-surface/80">
            {meetings.map((m) => (
              <li key={m.id}>
                <button
                  className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-2"
                  onClick={() => setOpen(open === m.id ? null : m.id)}
                  aria-expanded={open === m.id}
                >
                  <span className="w-24 shrink-0 font-mono text-xs text-ink-4">{formatDate(m.meeting_date)}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{m.title}</span>
                  <ChevronDown size={16} className={`shrink-0 text-ink-4 transition-transform ${open === m.id ? "rotate-180" : ""}`} />
                </button>
                {open === m.id && (
                  <pre className="max-h-[420px] overflow-auto border-t border-line bg-bg/60 px-5 py-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-2">
                    {m.transcript}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
