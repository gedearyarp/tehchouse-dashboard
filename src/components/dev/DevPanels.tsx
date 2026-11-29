"use client";

import { useState, useTransition } from "react";
import { ChevronDown, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { ONBOARDING_FIELDS, STATUS_CLASS, STATUS_LABEL } from "@/lib/constants";
import type { DocumentRow, Meeting, Question, Requirement, Review } from "@/lib/types";
import {
  removeQuestion,
  removeRequirement,
  saveMeeting,
  saveQuestion,
  saveRequirement,
  type ActionResult,
} from "@/app/[slug]/actions";
import { formatDate, groupByModule, moduleAnchor } from "@/components/client/format";

function useAction() {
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
function DeleteButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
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

// ---------- PRD ----------

export function DevPrd({
  slug,
  requirements,
  reviews,
  meetings,
}: {
  slug: string;
  requirements: Requirement[];
  reviews: Review[];
  meetings: Meeting[];
}) {
  const [adding, setAdding] = useState(false);
  const latest = new Map<string, Review>();
  for (const rv of reviews) if (!latest.has(rv.requirement_id)) latest.set(rv.requirement_id, rv);
  const meetingTitle = new Map(meetings.map((m) => [m.id, m.title]));
  const modules = Array.from(new Set(requirements.map((r) => r.module)));
  const groups = groupByModule(requirements);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        {groups.length > 1 ? (
          <nav className="flex flex-wrap gap-2" aria-label="Jump to module">
            {groups.map(([module, items]) => (
              <a key={module} href={`#${moduleAnchor(module)}`} className="border border-line px-3 py-1.5 text-xs text-ink-2 hover:border-ink-4 hover:text-ink">
                {module} <span className="ml-1 font-mono text-ink-4">{items.length}</span>
              </a>
            ))}
          </nav>
        ) : (
          <span />
        )}
        {!adding && (
          <button className="btn-primary" onClick={() => setAdding(true)}>
            <Plus size={15} /> Add requirement
          </button>
        )}
      </div>

      {adding && (
        <div className="mb-10">
          <RequirementForm slug={slug} modules={modules} onDone={() => setAdding(false)} />
        </div>
      )}

      {requirements.length === 0 && !adding && (
        <div className="panel text-sm leading-relaxed text-ink-2">
          No requirements yet. Add one manually, or save a transcript in Meetings and ask Claude to draft them.
        </div>
      )}

      <div className="space-y-12">
        {groups.map(([module, items]) => (
          <section key={module} id={moduleAnchor(module)} className="scroll-mt-20">
            <h2 className="mb-4 flex items-baseline gap-3 font-heading text-xl font-semibold">
              <span className="font-mono text-sm font-normal text-orange">{"//"}</span>
              {module}
            </h2>
            <div className="divide-y divide-line border border-line bg-surface/80">
              {items.map((r) => (
                <DevRequirement
                  key={r.id}
                  slug={slug}
                  req={r}
                  review={latest.get(r.id)}
                  modules={modules}
                  source={r.source_meeting_id ? meetingTitle.get(r.source_meeting_id) : undefined}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function DevRequirement({
  slug,
  req,
  review,
  modules,
  source,
}: {
  slug: string;
  req: Requirement;
  review?: Review;
  modules: string[];
  source?: string;
}) {
  const [editing, setEditing] = useState(false);
  const { pending, err, run } = useAction();
  if (editing) {
    return (
      <div className="p-4 sm:p-5">
        <RequirementForm slug={slug} req={req} modules={modules} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <article className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 flex-1 text-[16px] leading-snug font-semibold">{req.title}</h3>
        <span className={`tag shrink-0 ${STATUS_CLASS[req.status]}`}>{STATUS_LABEL[req.status]}</span>
      </div>
      {req.description && <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{req.description}</p>}
      {req.tech_notes && (
        <div className="mt-4 border-l-2 border-blue/60 bg-bg/60 px-4 py-3">
          <p className="label-mono text-blue">Tech notes</p>
          <p className="mt-1.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-ink-2">{req.tech_notes}</p>
        </div>
      )}
      {review?.action === "revisi" && review.comment && (
        <div className="mt-4 border-l-2 border-orange pl-3">
          <p className="text-sm whitespace-pre-wrap text-ink">{review.comment}</p>
          <p className="mt-1 text-xs text-ink-4">
            Change request from {review.reviewer_name}, {formatDate(review.created_at)}
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-4">
        <span>
          Updated by {req.updated_by === "ai" ? "AI" : "team"}, {formatDate(req.updated_at)}
          {source ? ` / from meeting "${source}"` : ""}
        </span>
        <span className="flex-1" />
        <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
          <Pencil size={13} /> Edit
        </button>
        <DeleteButton disabled={pending} onConfirm={() => run(() => removeRequirement(slug, req.id))} />
      </div>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
    </article>
  );
}

function RequirementForm({
  slug,
  req,
  modules,
  onDone,
}: {
  slug: string;
  req?: Requirement;
  modules: string[];
  onDone: () => void;
}) {
  const [v, setV] = useState({
    module: req?.module ?? modules[0] ?? "",
    title: req?.title ?? "",
    description: req?.description ?? "",
    tech_notes: req?.tech_notes ?? "",
  });
  const { pending, err, run } = useAction();
  const resetsStatus = !!req && req.status !== "draft" && (["module", "title", "description"] as const).some((k) => v[k] !== req[k]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let input: Parameters<typeof saveRequirement>[1] = { ...v };
    if (req) {
      // Only send changed fields, so editing tech notes doesn't reset the status.
      input = { id: req.id };
      for (const k of ["module", "title", "description", "tech_notes"] as const) {
        if (v[k] !== req[k]) input[k] = v[k];
      }
      if (Object.keys(input).length === 1) return onDone();
    }
    run(() => saveRequirement(slug, input), onDone);
  };

  return (
    <form onSubmit={submit} className="border border-line-strong bg-surface p-5 sm:p-6">
      <p className="label-mono">{req ? "[ Edit requirement ]" : "[ New requirement ]"}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label>
          <span className="text-sm font-medium text-ink-2">Module</span>
          <input className="input mt-1.5" list="module-options" value={v.module} onChange={(e) => setV({ ...v, module: e.target.value })} required />
          <datalist id="module-options">
            {modules.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label className="sm:col-span-2">
          <span className="text-sm font-medium text-ink-2">Title</span>
          <input className="input mt-1.5" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required />
        </label>
      </div>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Description</span>
        <span className="ml-2 text-xs text-ink-4">visible to client</span>
        <textarea rows={4} className="input mt-1.5 resize-y" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </label>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink-2">Tech notes</span>
        <span className="ml-2 text-xs text-ink-4">internal only</span>
        <textarea rows={3} className="input mt-1.5 resize-y font-mono text-xs" value={v.tech_notes} onChange={(e) => setV({ ...v, tech_notes: e.target.value })} />
      </label>
      {resetsStatus && (
        <p className="mt-4 border-l-2 border-orange pl-3 text-xs text-ink-2">
          Changing the module, title, or description sets the status back to Needs review, so the client will need to approve it again.
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Saving..." : req ? "Save changes" : "Add requirement"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
        {err && <span className="text-sm text-danger">{err}</span>}
      </div>
    </form>
  );
}

// ---------- Onboarding ----------

export function DevOnboarding({
  slug,
  onboarding,
  questions,
  documents,
}: {
  slug: string;
  onboarding: Record<string, string>;
  questions: Question[];
  documents: DocumentRow[];
}) {
  const [q, setQ] = useState("");
  const { pending, err, run } = useAction();
  const open = questions.filter((x) => !x.answer).length;
  return (
    <div className="space-y-12">
      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-heading text-xl font-semibold">Questions for the client</h2>
          <span className="font-mono text-xs text-ink-4">{open} unanswered</span>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveQuestion(slug, { question: q }), () => setQ(""));
          }}
        >
          <input className="input" placeholder="Write a new question for the client" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-primary shrink-0" disabled={pending || !q.trim()}>
            <Plus size={15} /> Add
          </button>
        </form>
        {err && <p className="mt-2 text-sm text-danger">{err}</p>}
        {questions.length > 0 && (
          <ul className="mt-4 divide-y divide-line border border-line bg-surface/80">
            {questions.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">{item.question}</p>
                  {item.answer ? (
                    <p className="mt-1.5 text-sm whitespace-pre-wrap text-ink-2">
                      {item.answer} <span className="text-xs text-ink-4">/ {item.answered_by}</span>
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs text-orange">Unanswered</p>
                  )}
                </div>
                <DeleteButton disabled={pending} onConfirm={() => run(() => removeQuestion(slug, item.id))} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-heading text-xl font-semibold">Company details</h2>
        <dl className="grid gap-px border border-line bg-line sm:grid-cols-2">
          {ONBOARDING_FIELDS.map((f) => (
            <div key={f.key} className={`bg-surface px-5 py-4 ${f.long ? "sm:col-span-2" : ""}`}>
              <dt className="text-xs text-ink-4">{f.label}</dt>
              <dd className="mt-1 text-sm whitespace-pre-wrap text-ink">{onboarding[f.key] || <span className="text-ink-4">Not filled in</span>}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-4 font-heading text-xl font-semibold">Client documents</h2>
        {documents.length === 0 ? (
          <p className="panel text-sm text-ink-3">The client hasn&apos;t uploaded any documents yet.</p>
        ) : (
          <ul className="divide-y divide-line border border-line bg-surface/80">
            {documents.map((d) => (
              <li key={d.id}>
                <a className="flex items-center gap-3 px-5 py-3.5 text-sm hover:bg-surface-2" href={`/api/documents/${d.id}?slug=${encodeURIComponent(slug)}`}>
                  <FileText size={16} className="shrink-0 text-ink-4" />
                  <span className="min-w-0 flex-1 truncate">{d.name}</span>
                  <span className="shrink-0 text-xs text-ink-4">
                    {d.uploaded_by ? `${d.uploaded_by}, ` : ""}
                    {formatDate(d.created_at)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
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
