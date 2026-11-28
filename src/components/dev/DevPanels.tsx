"use client";

import { useState, useTransition } from "react";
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
import { formatDate, groupByModule } from "@/components/client/PrdTab";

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

  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-500">
        Setiap perubahan judul, deskripsi, atau modul mengembalikan status ke Draft, jadi klien perlu approve ulang.
        Catatan teknis tidak terlihat klien dan tidak mengubah status.
      </p>
      {adding ? (
        <RequirementForm slug={slug} modules={modules} onDone={() => setAdding(false)} />
      ) : (
        <button className="btn-primary" onClick={() => setAdding(true)}>
          + Tambah requirement
        </button>
      )}
      {groupByModule(requirements).map(([module, items]) => (
        <section key={module}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">{module}</h2>
          <div className="space-y-3">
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
  if (editing) return <RequirementForm slug={slug} req={req} modules={modules} onDone={() => setEditing(false)} />;
  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium">{req.title}</h3>
        <span className={`badge shrink-0 ${STATUS_CLASS[req.status]}`}>{STATUS_LABEL[req.status]}</span>
      </div>
      {req.description && <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{req.description}</p>}
      {req.tech_notes && (
        <div className="mt-3 rounded-lg bg-neutral-50 p-3">
          <p className="text-xs font-semibold text-neutral-500">Catatan teknis</p>
          <p className="mt-1 whitespace-pre-wrap font-mono text-xs text-neutral-700">{req.tech_notes}</p>
        </div>
      )}
      {review?.action === "revisi" && review.comment && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          Revisi dari {review.reviewer_name}: {review.comment}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-neutral-400">
        <span>
          Diubah {req.updated_by === "ai" ? "AI" : "tim"}, {formatDate(req.updated_at)}
          {source ? ` · dari meeting "${source}"` : ""}
        </span>
        <span className="flex-1" />
        <button className="btn-ghost text-xs" onClick={() => setEditing(true)}>
          Edit
        </button>
        <button
          className="btn-ghost text-xs text-red-600"
          disabled={pending}
          onClick={() => window.confirm(`Hapus "${req.title}"?`) && run(() => removeRequirement(slug, req.id))}
        >
          Hapus
        </button>
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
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

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let input: Parameters<typeof saveRequirement>[1] = { ...v };
    if (req) {
      // Kirim hanya field yang berubah, supaya edit catatan teknis tidak mereset status.
      input = { id: req.id };
      for (const k of ["module", "title", "description", "tech_notes"] as const) {
        if (v[k] !== req[k]) input[k] = v[k];
      }
      if (Object.keys(input).length === 1) return onDone();
    }
    run(() => saveRequirement(slug, input), onDone);
  };

  return (
    <form onSubmit={submit} className="card space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className="text-sm font-medium">Modul</span>
          <input
            className="input mt-1"
            list="module-options"
            value={v.module}
            onChange={(e) => setV({ ...v, module: e.target.value })}
            required
          />
          <datalist id="module-options">
            {modules.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label className="sm:col-span-2">
          <span className="text-sm font-medium">Judul</span>
          <input className="input mt-1" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required />
        </label>
      </div>
      <label className="block">
        <span className="text-sm font-medium">Deskripsi (dilihat klien)</span>
        <textarea
          rows={4}
          className="input mt-1"
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Catatan teknis (internal)</span>
        <textarea
          rows={3}
          className="input mt-1 font-mono text-xs"
          value={v.tech_notes}
          onChange={(e) => setV({ ...v, tech_notes: e.target.value })}
        />
      </label>
      <div className="flex items-center gap-2">
        <button className="btn-primary" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Batal
        </button>
        {err && <span className="text-sm text-red-600">{err}</span>}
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
  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="font-semibold">Info dasar</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {ONBOARDING_FIELDS.map((f) => (
            <div key={f.key}>
              <dt className="text-xs text-neutral-500">{f.label}</dt>
              <dd className="whitespace-pre-wrap">{onboarding[f.key] || <span className="text-neutral-300">belum diisi</span>}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card">
        <h2 className="font-semibold">Pertanyaan untuk klien</h2>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveQuestion(slug, { question: q }), () => setQ(""));
          }}
        >
          <input className="input" placeholder="Tulis pertanyaan baru" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-primary shrink-0" disabled={pending || !q.trim()}>
            Tambah
          </button>
        </form>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        <ul className="mt-3 divide-y divide-neutral-100">
          {questions.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{item.question}</p>
                {item.answer ? (
                  <p className="mt-1 whitespace-pre-wrap text-neutral-700">
                    {item.answer} <span className="text-xs text-neutral-400">({item.answered_by})</span>
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-amber-700">Belum dijawab</p>
                )}
              </div>
              <button
                className="btn-ghost text-xs text-red-600"
                onClick={() => window.confirm("Hapus pertanyaan ini?") && run(() => removeQuestion(slug, item.id))}
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="font-semibold">Dokumen dari klien</h2>
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">Belum ada dokumen.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-100 text-sm">
            {documents.map((d) => (
              <li key={d.id} className="flex justify-between py-2">
                <a className="underline" href={`/api/documents/${d.id}?slug=${encodeURIComponent(slug)}`}>
                  {d.name}
                </a>
                <span className="text-xs text-neutral-400">
                  {d.uploaded_by}, {formatDate(d.created_at)}
                </span>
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
    <div className="space-y-6">
      <form
        className="card space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveMeeting(slug, v), () => setV({ title: "", meeting_date: today, transcript: "" }));
        }}
      >
        <h2 className="font-semibold">Tambah meeting</h2>
        <p className="text-sm text-neutral-500">
          Setelah disimpan, minta Claude: &quot;baca meeting terbaru di workspace ini lalu update PRD, pertanyaan, dan
          onboarding&quot;.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            className="input sm:col-span-2"
            placeholder="Judul, misal Kickoff dengan direksi"
            value={v.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
            required
          />
          <input
            type="date"
            className="input"
            value={v.meeting_date}
            onChange={(e) => setV({ ...v, meeting_date: e.target.value })}
          />
        </div>
        <textarea
          rows={8}
          className="input font-mono text-xs"
          placeholder="Paste transkrip atau notes meeting"
          value={v.transcript}
          onChange={(e) => setV({ ...v, transcript: e.target.value })}
          required
        />
        <div className="flex items-center gap-2">
          <button className="btn-primary" disabled={pending}>
            {pending ? "Menyimpan..." : "Simpan meeting"}
          </button>
          {err && <span className="text-sm text-red-600">{err}</span>}
        </div>
      </form>

      <ul className="space-y-3">
        {meetings.map((m) => (
          <li key={m.id} className="card">
            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === m.id ? null : m.id)}>
              <span className="font-medium">{m.title}</span>
              <span className="text-xs text-neutral-500">{formatDate(m.meeting_date)}</span>
            </button>
            {open === m.id && (
              <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 text-xs">
                {m.transcript}
              </pre>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
