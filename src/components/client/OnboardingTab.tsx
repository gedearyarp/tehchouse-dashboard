"use client";

import { useState, useTransition } from "react";
import { ONBOARDING_FIELDS } from "@/lib/constants";
import type { DocumentRow, Question } from "@/lib/types";
import { answerQuestion, getUploadUrl, registerDocument, saveOnboarding } from "@/app/[slug]/actions";
import { useReviewer } from "@/components/ReviewerProvider";
import { browserSupabase } from "@/lib/supabase-browser";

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
  const filled = ONBOARDING_FIELDS.filter((f) => onboarding[f.key]).length;
  const answered = questions.filter((q) => q.answer).length;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Info dasar" value={`${filled}/${ONBOARDING_FIELDS.length}`} />
        <Stat label="Pertanyaan terjawab" value={`${answered}/${questions.length}`} />
        <Stat label="Dokumen" value={String(documents.length)} />
      </div>
      <InfoForm slug={slug} onboarding={onboarding} />
      <QuestionsSection slug={slug} questions={questions} />
      <DocumentsSection slug={slug} documents={documents} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card py-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function InfoForm({ slug, onboarding }: { slug: string; onboarding: Record<string, string> }) {
  const [values, setValues] = useState<Record<string, string>>(onboarding);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveOnboarding(slug, values);
      setMsg(res.ok ? "Tersimpan" : res.error);
    });
  };

  return (
    <form onSubmit={submit} className="card">
      <h2 className="font-semibold">Info dasar</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {ONBOARDING_FIELDS.map((f) => (
          <label key={f.key} className={f.long ? "sm:col-span-2" : ""}>
            <span className="text-sm font-medium">{f.label}</span>
            {f.long ? (
              <textarea
                rows={3}
                className="input mt-1"
                placeholder={f.placeholder}
                value={values[f.key] ?? ""}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            ) : (
              <input
                className="input mt-1"
                placeholder={f.placeholder}
                value={values[f.key] ?? ""}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            )}
          </label>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
        {msg && <span className="text-sm text-neutral-500">{msg}</span>}
      </div>
    </form>
  );
}

function QuestionsSection({ slug, questions }: { slug: string; questions: Question[] }) {
  return (
    <section className="card">
      <h2 className="font-semibold">Pertanyaan dari tim</h2>
      {questions.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">Belum ada pertanyaan.</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100">
          {questions.map((q) => (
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
      if (res.ok) setEditing(false);
      else setErr(res.error);
    });
  };

  return (
    <li className="py-4">
      <p className="text-sm font-medium">{q.question}</p>
      {editing ? (
        <div className="mt-2 space-y-2">
          <textarea rows={2} className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <div className="flex items-center gap-2">
            <button className="btn-primary" disabled={pending || !answer.trim()} onClick={submit}>
              {pending ? "Menyimpan..." : "Kirim jawaban"}
            </button>
            {q.answer && (
              <button className="btn-ghost" onClick={() => setEditing(false)}>
                Batal
              </button>
            )}
            {err && <span className="text-sm text-red-600">{err}</span>}
          </div>
        </div>
      ) : (
        <div className="mt-1">
          <p className="whitespace-pre-wrap text-sm text-neutral-700">{q.answer}</p>
          <p className="mt-1 text-xs text-neutral-400">
            Dijawab {q.answered_by ?? ""}{" "}
            <button className="underline" onClick={() => setEditing(true)}>
              ubah
            </button>
          </p>
        </div>
      )}
    </li>
  );
}

function DocumentsSection({ slug, documents }: { slug: string; documents: DocumentRow[] }) {
  const { ensureReviewer } = useReviewer();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const r = await ensureReviewer();
    if (!r) return;
    setBusy(true);
    setErr(null);
    try {
      for (const file of Array.from(files)) {
        const up = await getUploadUrl(slug, file.name);
        if (!up.ok || !up.data) throw new Error(up.ok ? "Gagal upload" : up.error);
        const { error } = await browserSupabase()
          .storage.from("dash-documents")
          .uploadToSignedUrl(up.data.path, up.data.token, file);
        if (error) throw new Error(error.message);
        const reg = await registerDocument(slug, file.name, up.data.path, r.name);
        if (!reg.ok) throw new Error(reg.error);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal upload");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Dokumen</h2>
          <p className="text-sm text-neutral-500">SOP, format laporan, contoh dokumen, file Excel yang dipakai sekarang.</p>
        </div>
        <label className="btn-secondary cursor-pointer">
          {busy ? "Mengupload..." : "Upload"}
          <input type="file" multiple className="hidden" disabled={busy} onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      {documents.length > 0 && (
        <ul className="mt-3 divide-y divide-neutral-100 text-sm">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2">
              <a className="underline" href={`/api/documents/${d.id}?slug=${encodeURIComponent(slug)}`}>
                {d.name}
              </a>
              <span className="text-xs text-neutral-400">{d.uploaded_by}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
