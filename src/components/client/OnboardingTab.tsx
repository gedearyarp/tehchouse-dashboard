"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, FileText, Upload } from "lucide-react";
import { ONBOARDING_FIELDS } from "@/lib/constants";
import type { DocumentRow, Question } from "@/lib/types";
import { answerQuestion, getUploadUrl, registerDocument, saveOnboarding } from "@/app/[slug]/actions";
import { useReviewer } from "@/components/ReviewerProvider";
import { browserSupabase } from "@/lib/supabase-browser";
import { formatDate } from "./format";

export function OnboardingTab({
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
  return (
    <div className="space-y-12">
      <QuestionsSection slug={slug} questions={questions} />
      <InfoForm slug={slug} onboarding={onboarding} />
      <DocumentsSection slug={slug} documents={documents} />
    </div>
  );
}

function SectionTitle({ title, meta, hint }: { title: string; meta?: string; hint?: string }) {
  return (
    <div className="mb-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        {meta && <span className="font-mono text-xs text-ink-4">{meta}</span>}
      </div>
      {hint && <p className="mt-1 text-sm text-ink-3">{hint}</p>}
    </div>
  );
}

// ---------- Questions ----------

function QuestionsSection({ slug, questions }: { slug: string; questions: Question[] }) {
  const sorted = useMemo(
    () => [...questions].sort((a, b) => Number(!!a.answer) - Number(!!b.answer)),
    [questions],
  );
  const open = questions.filter((q) => !q.answer).length;
  return (
    <section>
      <SectionTitle
        title="Questions from our team"
        meta={questions.length ? `${questions.length - open}/${questions.length} answered` : undefined}
        hint={open ? "Short answers are fine. We'll follow up if we need more detail." : undefined}
      />
      {questions.length === 0 ? (
        <p className="panel text-sm text-ink-3">No questions yet. We&apos;ll add them after our meeting.</p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-surface/80">
          {sorted.map((q) => (
            <QuestionItem key={q.id} slug={slug} q={q} />
          ))}
        </ul>
      )}
    </section>
  );
}

function QuestionItem({ slug, q }: { slug: string; q: Question }) {
  const { ensureReviewer } = useReviewer();
  const [editing, setEditing] = useState(!q.answer);
  const [answer, setAnswer] = useState(q.answer ?? "");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    const r = await ensureReviewer();
    if (!r) return;
    start(async () => {
      const res = await answerQuestion(slug, q.id, answer, r);
      if (res.ok) {
        setEditing(false);
        setErr(null);
      } else setErr(res.error);
    });
  };

  return (
    <li className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center border ${q.answer && !editing ? "border-blue bg-blue/15 text-blue" : "border-line-strong"}`}
          aria-hidden="true"
        >
          {q.answer && !editing && <Check size={11} strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-relaxed font-medium text-ink">{q.question}</p>
          {editing ? (
            <div className="mt-3 space-y-3">
              <textarea
                rows={2}
                className="input resize-y"
                placeholder="Type your answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && answer.trim()) submit();
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button className="btn-primary" disabled={pending || !answer.trim()} onClick={submit}>
                  {pending ? "Sending..." : "Send answer"}
                </button>
                {q.answer && (
                  <button className="btn-ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                )}
                {err && <span className="text-sm text-danger">{err}</span>}
              </div>
            </div>
          ) : (
            <div className="mt-2">
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink-2">{q.answer}</p>
              <p className="mt-2 text-xs text-ink-4">
                {q.answered_by}
                {q.answered_at ? `, ${formatDate(q.answered_at)}` : ""}
                <span className="mx-2">/</span>
                <button className="text-ink-3 underline-offset-2 hover:text-ink hover:underline" onClick={() => setEditing(true)}>
                  Edit answer
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

// ---------- Company details ----------

function InfoForm({ slug, onboarding }: { slug: string; onboarding: Record<string, string> }) {
  const [values, setValues] = useState<Record<string, string>>(onboarding);
  const [saved, setSaved] = useState<Record<string, string>>(onboarding);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const dirty = ONBOARDING_FIELDS.some((f) => (values[f.key] ?? "") !== (saved[f.key] ?? ""));
  const filled = ONBOARDING_FIELDS.filter((f) => (saved[f.key] ?? "").trim()).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveOnboarding(slug, values);
      if (res.ok) {
        setSaved(values);
        setErr(null);
      } else setErr(res.error);
    });
  };

  return (
    <section>
      <SectionTitle title="Company details" meta={`${filled}/${ONBOARDING_FIELDS.length} filled in`} />
      <form onSubmit={submit} className="panel">
        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          {ONBOARDING_FIELDS.map((f) => (
            <label key={f.key} className={f.long ? "sm:col-span-2" : ""}>
              <span className="text-sm font-medium text-ink-2">{f.label}</span>
              {f.long ? (
                <textarea
                  rows={3}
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
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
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

// ---------- Documents ----------

function DocumentsSection({ slug, documents }: { slug: string; documents: DocumentRow[] }) {
  const { ensureReviewer } = useReviewer();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const r = await ensureReviewer();
    if (!r) return;
    setErr(null);
    try {
      for (const file of Array.from(files)) {
        setBusy(file.name);
        const up = await getUploadUrl(slug, file.name);
        if (!up.ok || !up.data) throw new Error(up.ok ? "Upload failed" : up.error);
        const { error } = await browserSupabase().storage.from("dash-documents").uploadToSignedUrl(up.data.path, up.data.token, file);
        if (error) throw new Error(`Couldn't upload ${file.name}: ${error.message}`);
        const reg = await registerDocument(slug, file.name, up.data.path, r.name);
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
      <SectionTitle
        title="Documents"
        meta={documents.length ? `${documents.length} file` : undefined}
        hint="SOPs, report templates, sample documents, or the spreadsheets you use today."
      />
      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-6 py-10 text-center transition-colors duration-150 ${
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
        <Upload size={20} className="text-ink-3" />
        <span className="text-sm text-ink">{busy ? `Uploading ${busy}...` : "Drop files here or click to browse"}</span>
        <span className="text-xs text-ink-4">You can upload several files at once</span>
        <input type="file" multiple className="sr-only" disabled={!!busy} onChange={(e) => onFiles(e.target.files)} />
      </label>
      {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      {documents.length > 0 && (
        <ul className="mt-4 divide-y divide-line border border-line bg-surface/80">
          {documents.map((d) => (
            <li key={d.id}>
              <a
                className="flex items-center gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-surface-2"
                href={`/api/documents/${d.id}?slug=${encodeURIComponent(slug)}`}
              >
                <FileText size={16} className="shrink-0 text-ink-4" />
                <span className="min-w-0 flex-1 truncate text-ink">{d.name}</span>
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
