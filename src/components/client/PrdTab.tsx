"use client";

import { useState, useTransition } from "react";
import { STATUS_CLASS, STATUS_LABEL } from "@/lib/constants";
import type { Requirement, Review, Signoff } from "@/lib/types";
import { reviewRequirement, signOff } from "@/app/[slug]/actions";
import { useReviewer } from "@/components/ReviewerProvider";

export function groupByModule(reqs: Requirement[]): [string, Requirement[]][] {
  const map = new Map<string, Requirement[]>();
  for (const r of reqs) {
    const list = map.get(r.module) ?? [];
    list.push(r);
    map.set(r.module, list);
  }
  return Array.from(map.entries());
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

export function PrdTab({
  slug,
  clientName,
  requirements,
  reviews,
  signoff,
}: {
  slug: string;
  clientName: string;
  requirements: Requirement[];
  reviews: Review[];
  signoff: Signoff | null;
}) {
  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const latestReview = new Map<string, Review>();
  for (const rv of reviews) if (!latestReview.has(rv.requirement_id)) latestReview.set(rv.requirement_id, rv);
  const changedAfterSignoff = signoff
    ? requirements.filter((r) => new Date(r.updated_at) > new Date(signoff.at)).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="print-only mb-6">
        <p className="text-xs font-semibold tracking-widest">TEHC HOUSE</p>
        <h1 className="mt-1 text-2xl font-semibold">Product Requirements: {clientName}</h1>
        <p className="text-sm text-neutral-500">Dicetak {formatDate(new Date().toISOString())}</p>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-600">
          <span className="font-semibold text-neutral-900">{confirmed}</span> dari {requirements.length} item sudah
          Confirmed
        </p>
        <button className="btn-secondary" onClick={() => window.print()}>
          Download PDF
        </button>
      </div>

      {requirements.length === 0 && (
        <div className="card text-sm text-neutral-500">Tim kami sedang menyusun requirement. Cek lagi nanti ya.</div>
      )}

      {groupByModule(requirements).map(([module, items]) => (
        <section key={module}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">{module}</h2>
          <div className="space-y-3">
            {items.map((r) => (
              <RequirementCard
                key={r.id}
                slug={slug}
                req={r}
                review={latestReview.get(r.id)}
                changedAfterSignoff={!!signoff && new Date(r.updated_at) > new Date(signoff.at)}
              />
            ))}
          </div>
        </section>
      ))}

      {requirements.length > 0 && (
        <SignoffPanel
          slug={slug}
          signoff={signoff}
          allConfirmed={confirmed === requirements.length}
          changedAfterSignoff={changedAfterSignoff}
        />
      )}
    </div>
  );
}

function RequirementCard({
  slug,
  req,
  review,
  changedAfterSignoff,
}: {
  slug: string;
  req: Requirement;
  review?: Review;
  changedAfterSignoff: boolean;
}) {
  const { ensureReviewer } = useReviewer();
  const [revising, setRevising] = useState(false);
  const [comment, setComment] = useState("");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const act = async (action: "setuju" | "revisi") => {
    const r = await ensureReviewer();
    if (!r) return;
    start(async () => {
      const res = await reviewRequirement(slug, req.id, action, r, action === "revisi" ? comment : undefined);
      if (res.ok) {
        setRevising(false);
        setComment("");
        setErr(null);
      } else setErr(res.error);
    });
  };

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium">{req.title}</h3>
        <div className="flex shrink-0 items-center gap-1.5">
          {changedAfterSignoff && <span className="badge bg-sky-50 text-sky-700 ring-sky-200">Berubah setelah sign-off</span>}
          <span className={`badge ${STATUS_CLASS[req.status]}`}>{STATUS_LABEL[req.status]}</span>
        </div>
      </div>
      {req.description && <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{req.description}</p>}

      {review && (
        <p className="mt-3 text-xs text-neutral-500">
          {review.action === "setuju" ? "Disetujui" : "Minta revisi"} oleh {review.reviewer_name}
          {review.reviewer_title ? ` (${review.reviewer_title})` : ""}, {formatDate(review.created_at)}
          {review.action === "revisi" && review.comment && (
            <span className="mt-1 block whitespace-pre-wrap rounded-lg bg-amber-50 p-2 text-amber-900">{review.comment}</span>
          )}
        </p>
      )}

      <div className="no-print mt-4">
        {revising ? (
          <div className="space-y-2">
            <textarea
              rows={3}
              autoFocus
              className="input"
              placeholder="Apa yang perlu diubah?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="flex gap-2">
              <button className="btn-primary" disabled={pending || !comment.trim()} onClick={() => act("revisi")}>
                Kirim revisi
              </button>
              <button className="btn-ghost" onClick={() => setRevising(false)}>
                Batal
              </button>
            </div>
          </div>
        ) : (
          req.status !== "confirmed" && (
            <div className="flex gap-2">
              <button className="btn-primary" disabled={pending} onClick={() => act("setuju")}>
                Setuju
              </button>
              <button className="btn-secondary" disabled={pending} onClick={() => setRevising(true)}>
                Minta revisi
              </button>
            </div>
          )
        )}
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      </div>
    </article>
  );
}

function SignoffPanel({
  slug,
  signoff,
  allConfirmed,
  changedAfterSignoff,
}: {
  slug: string;
  signoff: Signoff | null;
  allConfirmed: boolean;
  changedAfterSignoff: number;
}) {
  const { ensureReviewer } = useReviewer();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const needsResign = !!signoff && changedAfterSignoff > 0;

  const submit = async () => {
    const r = await ensureReviewer();
    if (!r) return;
    if (!window.confirm("Sign-off PRD ini? Versi ini akan dikunci sebagai baseline scope.")) return;
    start(async () => {
      const res = await signOff(slug, r);
      if (!res.ok) setErr(res.error);
    });
  };

  return (
    <section className="card border-neutral-900">
      <h2 className="font-semibold">Sign-off</h2>
      {signoff && (
        <p className="mt-1 text-sm text-neutral-700">
          Di-sign-off oleh <span className="font-medium">{signoff.name}</span>
          {signoff.title ? ` (${signoff.title})` : ""} pada {formatDate(signoff.at)}.
        </p>
      )}
      {needsResign && (
        <p className="mt-1 text-sm text-sky-700">
          Ada {changedAfterSignoff} item yang berubah setelah sign-off. Setujui item tersebut lalu sign-off ulang.
        </p>
      )}
      {(!signoff || needsResign) && (
        <div className="no-print mt-3">
          {!allConfirmed && <p className="text-sm text-neutral-500">Sign-off bisa dilakukan setelah semua item Confirmed.</p>}
          <button className="btn-primary mt-2" disabled={!allConfirmed || pending} onClick={submit}>
            {signoff ? "Sign-off ulang" : "Sign-off PRD"}
          </button>
          {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        </div>
      )}
    </section>
  );
}
