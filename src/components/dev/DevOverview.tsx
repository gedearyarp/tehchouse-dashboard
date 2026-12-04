"use client";

import { useState, useTransition } from "react";
import { Check, Eye, EyeOff, FileText, Plus, Trash2, Upload } from "lucide-react";
import { DETAIL_FIELDS, type DetailField } from "@/lib/constants";
import type { DocumentRow, ImportantLink, Question } from "@/lib/types";
import { LinksEditor } from "@/components/Links";
import {
  getUploadUrl,
  registerDocument,
  removeQuestion,
  saveDetails,
  saveQuestion,
  type ActionResult,
} from "@/app/[slug]/actions";
import { browserSupabase } from "@/lib/supabase-browser";
import { formatDate } from "@/components/client/format";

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

export function DevOverview({
  slug,
  details,
  questions,
  documents,
  links,
}: {
  slug: string;
  details: Record<string, string>;
  questions: Question[];
  documents: DocumentRow[];
  links: ImportantLink[];
}) {
  return (
    <div className="space-y-14">
      <section>
        <h2 className="font-heading text-xl font-semibold">Important links</h2>
        <p className="mt-1 mb-4 text-sm text-ink-3">Drive, Figma, repos, staging. Choose per link whether the client sees it.</p>
        <LinksEditor slug={slug} links={links} />
      </section>
      <DetailsForm slug={slug} details={details} />
      <Questions slug={slug} questions={questions} />
      <Documents slug={slug} documents={documents} />
    </div>
  );
}

// ---------- Client details ----------

function DetailsForm({ slug, details }: { slug: string; details: Record<string, string> }) {
  const [values, setValues] = useState<Record<string, string>>(details);
  const [saved, setSaved] = useState<Record<string, string>>(details);
  const { pending, err, run } = useAction();
  const dirty = DETAIL_FIELDS.some((f) => (values[f.key] ?? "") !== (saved[f.key] ?? ""));

  const field = (f: DetailField) => (
    <label key={f.key} className={f.long ? "sm:col-span-2" : ""}>
      <span className="text-sm font-medium text-ink-2">{f.label}</span>
      {f.long ? (
        <textarea
          rows={f.key === "project_summary" ? 4 : 3}
          className="input mt-1.5 resize-y"
          placeholder={f.placeholder}
          value={values[f.key] ?? ""}
          onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
        />
      ) : (
        <input
          className="input mt-1.5"
          placeholder={f.placeholder}
          value={values[f.key] ?? ""}
          onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
        />
      )}
    </label>
  );

  return (
    <section>
      <h2 className="font-heading text-xl font-semibold">Client details</h2>
      <p className="mt-1 text-sm text-ink-3">Fields under &quot;Shown to client&quot; appear on the client&apos;s Overview page.</p>
      <form
        className="mt-5 border border-line bg-surface/80"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveDetails(slug, values), () => setSaved(values));
        }}
      >
        <div className="p-5 sm:p-6">
          <p className="flex items-center gap-2 text-xs font-medium text-blue">
            <Eye size={14} /> Shown to client
          </p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">{DETAIL_FIELDS.filter((f) => f.public).map(field)}</div>
        </div>
        <div className="border-t border-line p-5 sm:p-6">
          <p className="flex items-center gap-2 text-xs font-medium text-ink-3">
            <EyeOff size={14} /> Team only
          </p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">{DETAIL_FIELDS.filter((f) => !f.public).map(field)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 sm:px-6">
          <button className="btn-primary" disabled={pending || !dirty}>
            {pending ? "Saving..." : "Save details"}
          </button>
          <span className="text-sm text-ink-3" aria-live="polite">
            {err ? <span className="text-danger">{err}</span> : dirty ? "You have unsaved changes" : "All changes saved"}
          </span>
        </div>
      </form>
    </section>
  );
}

// ---------- Open questions (internal) ----------

function Questions({ slug, questions }: { slug: string; questions: Question[] }) {
  const [q, setQ] = useState("");
  const { pending, err, run } = useAction();
  const open = questions.filter((x) => !x.answer);
  const answered = questions.filter((x) => x.answer);
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-heading text-xl font-semibold">Open questions</h2>
        <span className="font-mono text-xs text-ink-4">{open.length} open</span>
      </div>
      <p className="mt-1 text-sm text-ink-3">Things to clarify with the client in the next meeting. Team only.</p>
      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveQuestion(slug, { question: q }), () => setQ(""));
        }}
      >
        <input className="input" placeholder="Add a question to ask the client" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary shrink-0" disabled={pending || !q.trim()}>
          <Plus size={15} /> Add
        </button>
      </form>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {questions.length > 0 && (
        <ul className="mt-4 divide-y divide-line border border-line bg-surface/80">
          {[...open, ...answered].map((item) => (
            <QuestionRow key={item.id} slug={slug} q={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestionRow({ slug, q }: { slug: string; q: Question }) {
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(q.answer ?? "");
  const [asking, setAsking] = useState(false);
  const { pending, err, run } = useAction();
  return (
    <li className="p-5">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center border ${q.answer ? "border-blue bg-blue/15 text-blue" : "border-line-strong"}`}
          aria-hidden="true"
        >
          {q.answer && <Check size={11} strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">{q.question}</p>
          {editing ? (
            <div className="mt-3 space-y-2">
              <textarea rows={2} autoFocus className="input resize-y" placeholder="What did the client say?" value={answer} onChange={(e) => setAnswer(e.target.value)} />
              <div className="flex gap-2">
                <button
                  className="btn-primary"
                  disabled={pending}
                  onClick={() => run(() => saveQuestion(slug, { id: q.id, answer, answered_by: "Team" }), () => setEditing(false))}
                >
                  {pending ? "Saving..." : "Save answer"}
                </button>
                <button className="btn-ghost" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : q.answer ? (
            <p className="mt-1.5 text-sm whitespace-pre-wrap text-ink-2">
              {q.answer} <span className="text-xs text-ink-4">/ {q.answered_by}</span>
            </p>
          ) : null}
          {err && <p className="mt-2 text-sm text-danger">{err}</p>}
        </div>
        {!editing && (
          <div className="flex shrink-0 items-center">
            {asking ? (
              <span className="inline-flex items-center gap-1 text-xs">
                <span className="text-ink-3">Delete?</span>
                <button className="btn-ghost text-danger" onClick={() => run(() => removeQuestion(slug, q.id))}>
                  Yes
                </button>
                <button className="btn-ghost" onClick={() => setAsking(false)}>
                  Cancel
                </button>
              </span>
            ) : (
              <>
                <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
                  {q.answer ? "Edit answer" : "Answer"}
                </button>
                <button className="btn-ghost" onClick={() => setAsking(true)} aria-label="Delete question">
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

// ---------- Documents ----------

function Documents({ slug, documents }: { slug: string; documents: DocumentRow[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setErr(null);
    try {
      for (const file of Array.from(files)) {
        setBusy(file.name);
        const up = await getUploadUrl(slug, file.name);
        if (!up.ok || !up.data) throw new Error(up.ok ? "Upload failed" : up.error);
        const { error } = await browserSupabase().storage.from("dash-documents").uploadToSignedUrl(up.data.path, up.data.token, file);
        if (error) throw new Error(`Couldn't upload ${file.name}: ${error.message}`);
        const reg = await registerDocument(slug, file.name, up.data.path, "Team");
        if (!reg.ok) throw new Error(reg.error);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      <h2 className="font-heading text-xl font-semibold">Documents</h2>
      <p className="mt-1 text-sm text-ink-3">SOPs, report templates, and spreadsheets from the client. Team only.</p>
      <label
        className={`mt-5 flex cursor-pointer items-center justify-center gap-3 border border-dashed px-6 py-6 text-sm transition-colors ${
          drag ? "border-orange bg-orange/5" : "border-line-strong bg-surface/60 hover:border-ink-4"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        <Upload size={16} className="text-ink-3" />
        <span>{busy ? `Uploading ${busy}...` : "Drop files here or click to browse"}</span>
        <input type="file" multiple className="sr-only" disabled={!!busy} onChange={(e) => onFiles(e.target.files)} />
      </label>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {documents.length > 0 && (
        <ul className="mt-4 divide-y divide-line border border-line bg-surface/80">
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
  );
}
